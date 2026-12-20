#!/usr/bin/env python3
"""Pure/offline QA helpers. Inspect classic image bytes and ELF metadata; no provider execution."""
from contextlib import ExitStack
import hashlib
from pathlib import Path, PurePosixPath
import posixpath
import re
import subprocess
import tarfile

CONTROL = "usr/lib/postgresql/17/bin/pg_controldata"
LOADER = "lib64/ld-linux-x86-64.so.2"
HARD_LIB_DIRS = ("lib/x86_64-linux-gnu", "usr/lib/x86_64-linux-gnu", "lib64", "usr/lib64",
                 "lib", "usr/lib", "usr/local/lib")
DYNAMIC = re.compile(r"\(NEEDED\)\s+Shared library: \[([A-Za-z0-9_.+-]{1,128})\]")
ENV = {"PATH":"/usr/bin:/bin","LANG":"C","LC_ALL":"C","TZ":"UTC"}


class Refused(ValueError):
    pass


def need(condition):
    if not condition:
        raise Refused("real archive or ELF closure not proven")


def sha(b):
    return hashlib.sha256(b).hexdigest()


def lexical(s):
    need(isinstance(s,str) and len(s.encode("utf8"))<=1024 and not re.search(r"[\x00-\x1f\x7f\\]",s))
    norm = posixpath.normpath("/" + s.lstrip("/")).lstrip("/")
    need(not any(x.startswith(".wh.") for x in norm.split("/")))
    return norm


def drop(root, name, children_only=False):
    if not children_only:
        root.pop(name,None)
    for p in tuple(root):
        if not name or p.startswith(name+"/"):
            del root[p]


class Archive:
    def __init__(self,path,image_id,verify,index_fs=False):
        self.stack=ExitStack()
        try:
            self.outer=self.stack.enter_context(tarfile.open(path,mode="r:"))
            contents=verify["archive_members"](self.outer)
            get=verify["archive_item"]
            rows=verify["strict_json"](get(self.outer,contents,"manifest.json",262144))
            need(type(rows) is list and len(rows)==1)
            exact=verify["BLOB"]+image_id.removeprefix("sha256:")
            need(rows[0]["Config"]==exact)
            self.config=get(self.outer,contents,exact,262144)
            need("sha256:"+sha(self.config)==image_id)
            _, self.layers = verify["real_config"](self.config)
            paths=[verify["BLOB"]+x.removeprefix("sha256:") for x in self.layers]
            need(rows[0]["Layers"]==paths)
            self.fs={}
            for path,layer_id in zip(paths,self.layers):
                layer=contents[path]
                need(verify["layer_digest"](self.outer,layer)==layer_id)
                if not index_fs:
                    continue
                blob=self.stack.enter_context(self.outer.extractfile(layer))
                inner=self.stack.enter_context(tarfile.open(fileobj=blob,mode="r:"))
                changes={}
                removed=[]
                for i,entry in enumerate(inner):
                    need(i<200000)
                    raw=entry.name.removeprefix("./").rstrip("/")
                    if raw in ("","."):
                        need(entry.isdir())
                        continue
                    need(not raw.startswith("/") and all(p not in ("",".","..") for p in raw.split("/"))
                         and not re.search(r"[\x00-\x1f\x7f\\]",raw))
                    ancestor,leaf=posixpath.split(raw)
                    if leaf.startswith(".wh."):
                        need(entry.isfile() and entry.size==0 and all(not p.startswith(".wh.") for p in ancestor.split("/")))
                        if leaf==".wh..wh..opq":
                            removed.append((ancestor,True))
                        else:
                            target=posixpath.join(ancestor,leaf[4:])
                            need(target and lexical(target)==target)
                            removed.append((target,False))
                        continue
                    need(lexical(raw)==raw and raw not in changes)
                    changes[raw]=(inner,entry)
                for n,children in removed:
                    drop(self.fs,n,children)
                for n,value in changes.items():
                    if not value[1].isdir() and n in self.fs and self.fs[n][1].isdir():
                        drop(self.fs,n)
                    self.fs[n]=value
            need(not index_fs or 0 < len(self.fs)<250000)
        except BaseException:
            self.stack.close()
            raise

    def __enter__(self):
        return self

    def __exit__(self,*exc):
        return self.stack.__exit__(*exc)

    def select(self,name):
        current=lexical(name)
        for _ in range(40):
            parts=current.split("/")
            need(all(parts))
            for i in range(1,len(parts)+1):
                prefix="/".join(parts[:i])
                if prefix not in self.fs:
                    raise FileNotFoundError("reserved OCI file missing")
                inner,item=self.fs[prefix]
                need(not item.islnk()) # Historic inode binding is not treated as a current symlink.
                if item.issym():
                    goal=item.linkname
                    need(goal and not re.search(r"[\x00-\x1f\x7f\\]",goal))
                    if goal.startswith("/"):
                        target=goal
                    else:
                        target=posixpath.join(posixpath.dirname(prefix),goal)
                    current=lexical(posixpath.join(target,*parts[i:]))
                    break
                need(i==len(parts) or item.isdir())
            else:
                return current,inner,item
        raise Refused("OCI link closure did not verify")

    def read_file(self,path,max_size,exact_regular=False,empty=False):
        physical,inner,item=self.select(path)
        need(item.type in (tarfile.REGTYPE,tarfile.AREGTYPE) and item.sparse is None
             and (0 if empty else 1)<=item.size<=max_size and item.uid == 0 and item.gid == 0
             and not (item.mode & 0o7022) and set(item.pax_headers)<={"path","mtime","atime","ctime"}
             and (not exact_regular or physical==path))
        with inner.extractfile(item) as fp:
            raw=fp.read(max_size+1)
        need(len(raw)==item.size)
        return raw, physical


def readelf(scratch,raw,name,tool):
    need(len(raw)>64 and raw[:6]==b"\x7fELF\x02\x01" and raw[18:20]==b"\x3e\x00")
    point=scratch/name
    with point.open("xb") as out:
        out.write(raw)
    p=subprocess.run([str(tool),"-W","-h","-l","-d","-V",str(point)],cwd=scratch,env=ENV,close_fds=True,
                     stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=12,check=False)
    need(p.returncode==0 and not p.stderr and 0<len(p.stdout)<=262144)
    decoded=p.stdout.decode("ascii")
    need("Advanced Micro Devices X86-64" in decoded and "(RPATH)" not in decoded and "(RUNPATH)" not in decoded
         and "(AUDIT)" not in decoded and "(DEPAUDIT)" not in decoded and "(FILTER)" not in decoded
         and "(AUXILIARY)" not in decoded)
    deps=set(DYNAMIC.findall(decoded))
    need(decoded.count("(NEEDED)")==len(deps) and len(deps)<=30)
    wanted={}
    defined=set()
    state=None
    library=None
    for line in decoded.splitlines():
        if line.startswith("Version needs section "):
            state="needs"
        elif line.startswith("Version definition section "):
            state="definitions"
        elif line.startswith("Version symbols section "):
            state=None
        elif state=="needs":
            f=re.search(r"\bFile: ([A-Za-z0-9_.+-]{1,128})\s+Cnt:",line)
            n=re.search(r"\bName: ([A-Za-z0-9_.+-]{1,128})\s+Flags:",line)
            if f:
                library=f.group(1)
                need(library in deps)
            if n:
                need(library is not None)
                wanted.setdefault(library,set()).add(n.group(1))
        elif state=="definitions":
            match=re.search(r"\bName: ([A-Za-z0-9_.+-]{1,128})\s*$",line)
            if match and " Rev:" in line:
                defined.add(match.group(1))
    return {"deps":deps,"imports":wanted,"exports":defined,"text":decoded}


def elf_closure(scratch, image, helper, readelf_tool):
    try:
        preload,_=image.read_file("etc/ld.so.preload",4096,empty=True)
        need(not preload.strip())
    except FileNotFoundError:
        pass
    helper_info=readelf(scratch,helper,"control-helper",readelf_tool)
    need(helper_info["text"].count("Requesting program interpreter: /"+LOADER+"]")==1
         and helper_info["deps"] and helper_info["imports"])
    interp,chosen = image.read_file(LOADER,16*1024*1024)
    need(chosen.startswith(("lib/","lib64/","usr/lib/","usr/lib64/")))
    libraries={"ld-linux-x86-64.so.2":readelf(scratch,interp,"official-interpreter",readelf_tool)}
    seen={sha(interp)}
    queue=[helper_info,*libraries.values()]
    for current in queue:
        for name in current["deps"]:
            if name not in libraries:
                data={}
                for location in HARD_LIB_DIRS:
                    try:
                        raw,real=image.read_file(location+"/"+name,32*1024*1024)
                        need(real.startswith(("lib/","lib64/","usr/lib/","usr/lib64/","usr/local/lib/")))
                    except FileNotFoundError:
                        continue
                    data[sha(raw)]=raw
                need(len(data)==1 and len(libraries)<40)
                digest,raw=next(iter(data.items()))
                need(digest not in seen)
                seen.add(digest)
                libraries[name]=readelf(scratch,raw,"lib-"+str(len(libraries)),readelf_tool)
                queue.append(libraries[name])
            need(current["imports"].get(name,set()) <= libraries[name]["exports"])
    return {"classification":"static-declared-bookworm-elf-dependencies-and-versions-only", "libCount":len(libraries),
            "interpreterSHA256":sha(interp), "dynamicLoaderRan":False}
