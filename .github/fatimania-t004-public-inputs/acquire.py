#!/usr/bin/env python3
"""One-shot public release intake only. No application, package, image or provider runner."""
import base64
import errno
import hashlib
import json
import lzma
import os
from pathlib import Path
import re
import signal
import socket
import ssl
import stat
import struct
import subprocess
import sys
import tarfile
import tempfile
import urllib.error
import urllib.parse
import urllib.request

REPO = "Kendot1/fatimania"
RID = "1491510293"
HEAD = "3b84583dcd1457cd7f035c9e1d4561b73a4a53b6"
TREE = "8ccf15e7d2cac551fcde88b786d84223eed2dfcb"
LOCK = "cf299a2329eb52015af8f1ee200c7a41bad7be17"
EPOCH = 1797779287
RING = "20261129.29.1"
BRANCH = "qa/fatimania-t004-public-inputs-3b84583-v1"
WORKFLOW = ".github/workflows/fatimania-t004-public-inputs.yml"
PREFIX = ".github/fatimania-t004-public-inputs/"
STAGED = {PREFIX + "acquire.py", PREFIX + "public-inputs.json", WORKFLOW}
MANIFEST_SHA = "1f0b16ea36d965e9087906e329b98bcec5dc35d41d8def7f021c1e97f6c53a34"
MAX_BODY = 261694465
CHUNK = 262144
MAX_DECODED = 402653184
MAX_LEAF = 184549376
MAX_MEMBERS = 50000
NODE_LABEL = "node-v24.24.0-linux-x64.tar.xz"
NODE_LEAF = "node-v24.24.0-linux-x64/bin/node"
PNPM_LABEL = "pnpm-linuxstatic-x64"
NATIVE_ORDER = (
    "postgres-17.12.0.006-r0-linux-amd64.tar.zst",
    "postgres-17.12.0.006-r0-linux-amd64.manifest.json",
    "postgrest-v16.7-r0-linux-amd64.tar.zst",
    "postgrest-v16.7-r0-linux-amd64.manifest.json",
    "auth-v2.199.0-r0-linux-amd64.tar.zst",
    "auth-v2.199.0-r0-linux-amd64.manifest.json",
    "mailpit-v1.31.3-r0-linux-amd64.tar.zst",
    "mailpit-v1.31.3-r0-linux-amd64.manifest.json",
)
NETWORK_STEPS = {"request", "redirect-policy", "response-status", "response-encoding", "response-length",
                 "open-scratch", "stream-read", "stream-bound", "write-scratch", "end-witness",
                 "expected-size", "sha256-pin", "close-scratch", "remove-scratch"}
NODE_STEPS = {"decode-scratch", "xz-stream", "decoded-bound", "tar-scan", "node-member", "elf-header", "leaf-sha256"}
LOCAL_STATUS = {
    "preflight": {"unknown", "runner-ring", "event-origin", "git-version", "exact-tree", "exact-delta",
                  "workflow-bytes", "manifest-bytes", "manifest-schema", "acquisition-plan", "dispose-scratch"},
    "source-git": {"local-clone", "detached-parent", "parent-tree", "source-epoch"},
    "pnpm-lock.yaml": {"exact-lock-blob", "integrity-only-lock"},
}
GUARD_REASONS = {"check-refused", "declared-size-mismatch", "size-mismatch", "sha256-mismatch",
                 "overlong-response", "overlong-sentinel", "decoded-size-limit", "invalid-node-archive",
                 "invalid-elf", "redirect-refused", "lock-mismatch"}
TAG_RE = r"[A-Za-z0-9._-]{1,100}"


class Refused(ValueError):
    def __init__(self, reason="check-refused"):
        self.category = reason if reason in GUARD_REASONS else "check-refused"


class Deadline(TimeoutError):
    pass


def require(ok, reason="check-refused"):
    if not ok:
        raise Refused(reason)


class Checkpoint:
    def __init__(self):
        self.allowed = {k: set(v) for k, v in LOCAL_STATUS.items()}
        self.pair = ("preflight", "unknown")

    def mark(self, name, step):
        self.pair = ("preflight", "unknown")
        require(name in self.allowed and step in self.allowed[name])
        self.pair = (name, step)

    def register(self, assets):
        self.mark("preflight", "acquisition-plan")
        names = [row["publicLabel"] for row in assets]
        require(names == [NODE_LABEL, PNPM_LABEL, *NATIVE_ORDER])
        for label in names:
            self.allowed[label] = NETWORK_STEPS | (NODE_STEPS if label == NODE_LABEL else set())


def safe_reason(exc):
    if isinstance(exc, Refused):
        return exc.category
    if isinstance(exc,KeyboardInterrupt):
        return "interrupted"
    if isinstance(exc, urllib.error.HTTPError):
        return ("http-" + str(exc.code)) if type(exc.code) is int and 100 <= exc.code <= 599 else "http-failure"
    reason = exc.reason if isinstance(exc, urllib.error.URLError) else exc
    if isinstance(reason, ssl.SSLCertVerificationError):
        return "certificate-verification"
    if isinstance(reason, ssl.SSLError):
        return "tls-failure"
    if isinstance(reason, (TimeoutError, subprocess.TimeoutExpired)):
        return "timeout"
    if isinstance(reason, socket.gaierror):
        return "dns-failure"
    if isinstance(reason, ConnectionError):
        return "connection-failure"
    if isinstance(reason, subprocess.CalledProcessError):
        return "git-exit-nonzero"
    if isinstance(reason, (tarfile.TarError, lzma.LZMAError, EOFError)):
        return "invalid-node-archive"
    if isinstance(reason, OSError):
        return {errno.EACCES:"permission-denied", errno.EPERM:"permission-denied",
                errno.ENOSPC:"no-space", errno.ENOENT:"missing-file", errno.EIO:"local-io-failure"
                }.get(reason.errno, "io-failure")
    return "transport-failure" if isinstance(exc, urllib.error.URLError) else "unclassified-failure"


def failure(status, exc, identity):
    name, step = status.pair
    if step not in status.allowed.get(name, set()):
        name, step = "preflight", "unknown"
    return {"scope":"public-input-acquisition-only","status":"blocked","input":name,
            "step":step,"reason":safe_reason(exc),"run":identity}


def strict_json(raw):
    def unique(pairs):
        data = dict(pairs)
        require(len(pairs) == len(data))
        return data
    return json.loads(raw, object_pairs_hook=unique)


def manifest(raw, status):
    status.mark("preflight", "manifest-bytes")
    require(hashlib.sha256(raw).hexdigest() == MANIFEST_SHA, "sha256-mismatch")
    status.mark("preflight", "manifest-schema")
    m = strict_json(raw)
    require(type(m) is dict and set(m)=={"schema","sourceHead","sourceTree","sourceLock","acceptedBodyBudget","assets"}
            and (m["schema"],m["sourceHead"],m["sourceTree"],m["sourceLock"],m["acceptedBodyBudget"])
            ==("fatimania-t004-acquisition-only-v1",HEAD,TREE,LOCK,MAX_BODY))
    fields={"publicLabel","url","sha256","maxBytes","exactBytes","releaseAssetID","releaseTag","kind"}
    rows=m["assets"]
    require(type(rows) is list and len(rows)==10 and all(type(x) is dict and set(x)==fields for x in rows))
    require([x["publicLabel"] for x in rows]==[NODE_LABEL,PNPM_LABEL,*NATIVE_ORDER])
    labels=set()
    urls=set()
    for i,x in enumerate(rows):
        label=x["publicLabel"]
        require(label not in labels and x["url"] not in urls and re.fullmatch(r"[0-9a-f]{64}",x["sha256"])
                and re.fullmatch(TAG_RE,x["releaseTag"]) and type(x["maxBytes"]) is int and x["maxBytes"]>0)
        labels.add(label)
        urls.add(x["url"])
        if i==0:
            require((x["kind"],x["releaseTag"],x["releaseAssetID"],x["maxBytes"],x["exactBytes"])==
                    ("node-archive","v24.24.0",None,83886080,None))
            require(x["url"]=="https://nodejs.org/dist/v24.24.0/"+label)
        else:
            require(type(x["exactBytes"]) is int and x["maxBytes"]==x["exactBytes"]
                    and type(x["releaseAssetID"]) is int and x["releaseAssetID"]>0)
            if i==1:
                require((x["kind"],x["releaseTag"],x["exactBytes"])==("standalone-package-manager","v10.25.0",63469407)
                        and x["url"]=="https://github.com/pnpm/pnpm/releases/download/v10.25.0/"+label)
            else:
                require(x["kind"]==("native-archive" if i%2==0 else "native-manifest")
                        and x["url"]=="https://github.com/supabase/slim-services/releases/download/"+x["releaseTag"]+"/"+label)
    require(sum(x["maxBytes"] for x in rows)==MAX_BODY and sum(x["maxBytes"] for x in rows[2:])==114338978)
    return rows


def owned_bytes(path, maximum):
    require(path.is_absolute() and path.resolve(strict=True)==path)
    fd=os.open(path,os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK | os.O_CLOEXEC)
    with os.fdopen(fd,"rb") as fp:
        st=os.fstat(fd)
        require(stat.S_ISREG(st.st_mode) and not st.st_mode & 0o7022 and st.st_uid in (0,os.geteuid())
                and 0<st.st_size<=maximum)
        raw=fp.read(maximum+1)
        require(len(raw)==st.st_size)
        return raw


def git(root, env, *params):
    p=subprocess.run(["/usr/bin/git","-c","core.hooksPath=/dev/null",*params],cwd=root,env=env,
                     stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,
                     close_fds=True,timeout=32,check=True)
    require(len(p.stdout)<=640*1024)
    return p.stdout


def env_for(root):
    home=root/"owned-home"
    home.mkdir(mode=0o700)
    return {"PATH":"/usr/bin:/bin","HOME":str(home),"LANG":"C.UTF-8","LC_ALL":"C.UTF-8","TZ":"UTC",
            "TMPDIR":str(root),"GIT_CONFIG_NOSYSTEM":"1","GIT_CONFIG_GLOBAL":"/dev/null",
            "GIT_NO_REPLACE_OBJECTS":"1","GIT_OPTIONAL_LOCKS":"0","GIT_TERMINAL_PROMPT":"0",
            "GIT_ALLOW_PROTOCOL":"file"}


def runner(status):
    status.mark("preflight","runner-ring")
    e=os.environ
    static={"RUNNER_ENVIRONMENT":"github-hosted","RUNNER_OS":"Linux","RUNNER_ARCH":"X64",
            "ImageOS":"ubuntu24","ImageVersion":RING,"GITHUB_REPOSITORY":REPO,"GITHUB_REPOSITORY_ID":RID}
    require(sys.flags.isolated and sys.flags.dont_write_bytecode and sys.platform=="linux"
            and os.geteuid()!=0 and os.uname().machine=="x86_64"
            and all(e.get(k)==v for k,v in static.items()))
    temp=Path(e["RUNNER_TEMP"])
    repo=Path(e["GITHUB_WORKSPACE"])
    require(all(x.is_absolute() and x.resolve(strict=True)==x and x.is_dir() for x in (temp,repo))
            and temp.stat().st_uid==os.geteuid() and not temp.stat().st_mode & 0o022)
    return temp,repo


def origin(status,repo,env,identity):
    status.mark("preflight","event-origin")
    e=os.environ
    tip=e["GITHUB_SHA"]
    runid=e["GITHUB_RUN_ID"]
    ref=REPO+"/"+WORKFLOW+"@refs/heads/"+BRANCH
    payload=strict_json(owned_bytes(Path(e["GITHUB_EVENT_PATH"]),2*1024*1024))
    require(re.fullmatch(r"[a-f0-9]{40}",tip) and re.fullmatch(r"[1-9][0-9]{0,19}",runid)
            and e["GITHUB_RUN_ATTEMPT"]=="1" and e["GITHUB_EVENT_NAME"]=="push"
            and e["GITHUB_REF"]=="refs/heads/"+BRANCH and e["GITHUB_WORKFLOW_REF"]==ref and e["GITHUB_WORKFLOW_SHA"]==tip
            and payload.get("created") is True and payload.get("deleted") is False and payload.get("forced") is False
            and payload["before"]=="0"*40 and payload["after"]==tip and str(payload["repository"]["id"])==RID)
    identity.update({"id":runid,"attempt":"1","commit":tip,"workflowSHA":tip,"workflowRef":ref,"runnerImage":RING})
    status.mark("preflight","git-version")
    git_stat=Path("/usr/bin/git").resolve(strict=True).stat()
    require(stat.S_ISREG(git_stat.st_mode) and git_stat.st_uid==0 and not git_stat.st_mode & 0o7022
            and bool(git_stat.st_mode & 0o111) and git(repo,env,"--version").strip()==b"git version 2.56.1")
    status.mark("preflight","exact-tree")
    require(git(repo,env,"rev-parse","HEAD").decode().strip()==tip
            and git(repo,env,"rev-parse","--is-shallow-repository").strip()==b"true"
            and git(repo,env,"rev-list","--count",tip).strip()==b"2"
            and git(repo,env,"rev-list","--parents","-n","1",tip).decode().split()==[tip,HEAD]
            and git(repo,env,"rev-parse",HEAD+"^{tree}").decode().strip()==TREE)
    status.mark("preflight","exact-delta")
    rows=git(repo,env,"diff-tree","--no-renames","--name-status","-r",HEAD,tip).decode().splitlines()
    require(len(rows)==3 and set(rows)=={"A\t"+path for path in STAGED})
    status.mark("preflight","workflow-bytes")
    require(Path(__file__).resolve()==repo/PREFIX/"acquire.py")
    for relative in STAGED:
        require(owned_bytes(repo/relative,128*1024)==git(repo,env,"show",tip+":"+relative))


def local_source(repo,root,env,status):
    source=root/"source"
    status.mark("source-git","local-clone")
    git(root,env,"clone","--local","--no-hardlinks","--no-checkout",str(repo),str(source))
    status.mark("source-git","detached-parent")
    git(source,env,"checkout","--detach",HEAD)
    status.mark("source-git","parent-tree")
    require(git(source,env,"rev-parse","HEAD","HEAD^{tree}").decode().split()==[HEAD,TREE])
    status.mark("pnpm-lock.yaml","exact-lock-blob")
    raw=owned_bytes(source/"pnpm-lock.yaml",512*1024)
    require(git(source,env,"hash-object","pnpm-lock.yaml").decode().strip()==LOCK
            and hashlib.sha1(("blob "+str(len(raw))+"\x00").encode()+raw).hexdigest()==LOCK,"lock-mismatch")
    status.mark("pnpm-lock.yaml","integrity-only-lock")
    text=raw.decode("utf8")
    parts=re.findall(r"^\s+resolution: ([^\r\n]+)$",text,re.M)
    vals=[re.fullmatch(r"\{integrity: sha512-([A-Za-z0-9+/]+={0,2})\}",r) for r in parts]
    require(len(parts)==599 and all(v and len(base64.b64decode(v.group(1),validate=True))==64 for v in vals)
            and not re.search(r"^\s*(tarball|repo|directory|patchedDependencies|overrides):",text,re.M),"lock-mismatch")
    status.mark("source-git","source-epoch")
    require(git(source,env,"show","-s","--format=%ct",HEAD).decode().strip()==str(EPOCH))


class OneTransfer(urllib.request.HTTPRedirectHandler):
    max_redirections=3
    max_repeats=1

    def __init__(self, original, label, status):
        self.original=urllib.parse.urlsplit(original)
        self.seen={original}
        self.label=label
        self.status=status

    def http_error_302(self, req, fp, code, msg, headers):
        # The stdlib's default redirect handler drains fp.read() before following.
        # Close instead: intermediate response bodies do not get a byte budget.
        self.status.mark(self.label,"redirect-policy")
        try:
            location=headers.get_all("Location",[])
            require(len(location)==1 and 1<=len(location[0])<=4096
                    and not re.search(r"[\x00-\x20\x7f]",location[0]),"redirect-refused")
            target=urllib.parse.urljoin(req.full_url,location[0])
            follow=self.redirect_request(req,fp,code,msg,headers,target)
            require(follow is not None,"redirect-refused")
        finally:
            fp.close()
        return self.parent.open(follow,timeout=req.timeout)

    http_error_301=http_error_303=http_error_307=http_error_308=http_error_302

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        self.status.mark(self.label,"redirect-policy")
        try:
            u=urllib.parse.urlsplit(newurl)
            port=u.port
        except ValueError:
            raise Refused("redirect-refused") from None
        official={"nodejs.org"} if self.original.hostname=="nodejs.org" else {
            "github.com","release-assets.githubusercontent.com","objects.githubusercontent.com"}
        require(req.get_method()=="GET" and code in (301,302,303,307,308) and u.scheme=="https"
                and u.hostname in official and port is None and not (u.username or u.password or u.fragment)
                and u.path.startswith("/") and len(newurl)<=4096 and newurl not in self.seen and len(self.seen)<=3,
                "redirect-refused")
        self.seen.add(newurl)
        self.status.mark(self.label,"request")
        return super().redirect_request(req,fp,code,msg,headers,newurl)


def fetch(asset,sink,budget,status):
    label=asset["publicLabel"]
    status.mark(label,"request")
    opener=urllib.request.build_opener(urllib.request.ProxyHandler({}),OneTransfer(asset["url"],label,status))
    request=urllib.request.Request(asset["url"],headers={"User-Agent":"Fatimania-Public-Input-Qualification",
                                                          "Accept-Encoding":"identity"},method="GET")
    digest=hashlib.sha256()
    size=0
    try:
        opened=opener.open(request,timeout=20)
    except urllib.error.HTTPError as exc:
        exc.close()
        raise
    with opened as response:
        status.mark(label,"response-status")
        require(response.status==200)
        status.mark(label,"response-encoding")
        require(response.headers.get("Content-Encoding","identity")=="identity")
        status.mark(label,"response-length")
        lengths=response.headers.get_all("Content-Length",[])
        declared=None if not lengths else lengths[0]
        if declared is not None:
            require(len(lengths)==1 and re.fullmatch(r"[0-9]{1,10}",declared),"declared-size-mismatch")
            declared=int(declared)
            require(0<declared<=min(asset["maxBytes"],MAX_BODY-budget[0])
                    and (asset["exactBytes"] is None or declared==asset["exactBytes"]),"declared-size-mismatch")
        while True:
            remaining=min(asset["maxBytes"]-size,MAX_BODY-budget[0])
            if remaining==0:
                status.mark(label,"end-witness")
                require(response.read(1)==b"","overlong-sentinel")
                break
            status.mark(label,"stream-read")
            want=min(remaining,CHUNK)
            data=response.read(want)
            if not data:
                break
            status.mark(label,"stream-bound")
            require(len(data)<=want,"overlong-response")
            size+=len(data)
            budget[0]+=len(data)
            digest.update(data)
            status.mark(label,"write-scratch")
            require(sink.write(data)==len(data))
    status.mark(label,"expected-size")
    require(size>0 and (declared is None or size==declared)
            and (asset["exactBytes"] is None or size==asset["exactBytes"]),"size-mismatch")
    status.mark(label,"sha256-pin")
    require(digest.hexdigest()==asset["sha256"],"sha256-mismatch")
    return {"name":label,"bytes":size,"sha256":digest.hexdigest()}


def node_leaf(compressed,root,status):
    status.mark(NODE_LABEL,"decode-scratch")
    with tempfile.TemporaryFile(mode="w+b",dir=root) as raw:
        decoder=lzma.LZMADecompressor(format=lzma.FORMAT_XZ,memlimit=128*1024*1024)
        decoded=0
        while not decoder.eof:
            status.mark(NODE_LABEL,"xz-stream")
            if decoder.needs_input:
                more=compressed.read(CHUNK)
                require(more,"invalid-node-archive")
            else:
                more=b""
            data=decoder.decompress(more,max_length=min(CHUNK,MAX_DECODED-decoded+1))
            status.mark(NODE_LABEL,"decoded-bound")
            decoded+=len(data)
            require(decoded<=MAX_DECODED,"decoded-size-limit")
            require(raw.write(data)==len(data))
        status.mark(NODE_LABEL,"xz-stream")
        padding=decoder.unused_data+compressed.read(CHUNK+1)
        require(len(padding)<=CHUNK and len(padding)%4==0 and not padding.strip(b"\x00")
                and compressed.read(1)==b"","invalid-node-archive")
        raw.seek(0)
        status.mark(NODE_LABEL,"tar-scan")
        with tarfile.open(fileobj=raw,mode="r:") as tar:
            picked=None
            for n,m in enumerate(tar,1):
                require(n<=MAX_MEMBERS,"invalid-node-archive")
                if m.name==NODE_LEAF:
                    status.mark(NODE_LABEL,"node-member")
                    require(picked is None and m.type==tarfile.REGTYPE and m.sparse is None and not m.linkname
                            and 64<=m.size<=MAX_LEAF and m.mode & 0o111 and not m.mode & 0o7000,"invalid-node-archive")
                    picked=m
                    status.mark(NODE_LABEL,"tar-scan")
            status.mark(NODE_LABEL,"node-member")
            require(picked is not None,"invalid-node-archive")
            with tar.extractfile(picked) as fp:
                status.mark(NODE_LABEL,"elf-header")
                hdr=fp.read(64)
                require(len(hdr)==64 and hdr[:7]==b"\x7fELF\x02\x01\x01" and hdr[7] in (0,3)
                        and struct.unpack_from("<HHI",hdr,16) in ((2,62,1),(3,62,1))
                        and struct.unpack_from("<H",hdr,52)[0]==64,"invalid-elf")
                status.mark(NODE_LABEL,"leaf-sha256")
                h=hashlib.sha256(hdr)
                count=64
                while count<picked.size:
                    data=fp.read(min(CHUNK,picked.size-count))
                    require(data,"invalid-node-archive")
                    count+=len(data)
                    h.update(data)
                require(count==picked.size and fp.read(1)==b"","invalid-node-archive")
                return {"bytes":count,"sha256":h.hexdigest(),"elf":"ELF64-little-endian-x86_64","executed":False}


def qualify(assets,repo,root,env,status):
    status.register(assets)
    local_source(repo,root,env,status)
    count=[0]
    receipts=[]
    leaf=None
    for i,asset in enumerate(assets,1):
        label=asset["publicLabel"]
        status.mark(label,"open-scratch")
        # Deliberately opaque local basename: public labels come only from the pinned manifest.
        target=root/f"object-{i:02d}.bin"
        with target.open("x+b",buffering=0) as sink:
            item=fetch(asset,sink,count,status)
            if label==NODE_LABEL:
                status.mark(label,"decode-scratch")
                sink.seek(0)
                leaf=node_leaf(sink,root,status)
            status.mark(label,"close-scratch")
        status.mark(label,"remove-scratch")
        target.unlink()
        receipts.append(item)
    status.mark("preflight","acquisition-plan")
    require(len(receipts)==10 and leaf is not None and 0<count[0]<=MAX_BODY)
    return {"acceptedBodyBytes":count[0],"acceptedBodyBudget":MAX_BODY,"verifiedInputs":receipts,"nodeLeaf":leaf}


def deadline(_sig,_frame):
    raise Deadline()


def main():
    status=Checkpoint()
    identity={}
    scratch=None
    armed=False
    try:
        os.umask(0o077)
        signal.signal(signal.SIGALRM,deadline)
        signal.setitimer(signal.ITIMER_REAL,420.0)
        armed=True
        temp,repo=runner(status)
        status.mark("preflight","acquisition-plan")
        scratch=tempfile.TemporaryDirectory(prefix="fatimania-public-inputs-",dir=temp)
        root=Path(scratch.name)
        env=env_for(root)
        origin(status,repo,env,identity)
        status.mark("preflight","manifest-bytes")
        assets=manifest(owned_bytes(repo/PREFIX/"public-inputs.json",16384),status)
        result=qualify(assets,repo,root,env,status)
        status.mark("preflight","dispose-scratch")
        scratch.cleanup()
        scratch=None
    except (Exception,KeyboardInterrupt) as exc:
        event=failure(status,exc,identity)
        if armed:
            signal.setitimer(signal.ITIMER_REAL,0)
        if scratch is not None:
            try:
                scratch.cleanup()
            except Exception:
                pass  # Preserve first failure; this fresh runner is decommissioned by GitHub.
        print(json.dumps(event,sort_keys=True),file=sys.stderr)
        return 2
    finally:
        if armed:
            signal.setitimer(signal.ITIMER_REAL,0)
    print(json.dumps({"scope":"public-input-acquisition-only","status":"verified","run":identity,
                      "sourceHead":HEAD,"sourceLock":LOCK,"runtimeApproved":False,**result},sort_keys=True))
    return 0


if __name__=="__main__":
    raise SystemExit(main())
