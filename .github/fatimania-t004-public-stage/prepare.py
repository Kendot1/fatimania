#!/usr/bin/env python3
"""Future one-shot public staging only. Never start/load a container or run the provider."""
import base64
import ctypes
import errno
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import sys
import tarfile
import tempfile
import urllib.parse
import urllib.request

REPO="Kendot1/fatimania"
RID="1491510293"
HEAD="3b84583dcd1457cd7f035c9e1d4561b73a4a53b6"
TREE="8ccf15e7d2cac551fcde88b786d84223eed2dfcb"
LOCK="cf299a2329eb52015af8f1ee200c7a41bad7be17"
BRANCH="qa/fatimania-t004-public-stage-3b84583-v1"
WORKFLOW=".github/workflows/fatimania-t004-public-stage.yml"
PREFIX=".github/fatimania-t004-public-stage/"
FROZEN={
    "fixture-supervisor.mjs": "7c1a0c003b888586816451023bb9f07b20f8dc84b0de68efc687cb34d4e5959f",
    "verify-build.py": "a406186bd3dc44a337b67d6d765417228ad116bb29aed9b595d38940f76a2d66",
    "stage-assemble.py": "8b5b08c862cd2c17c1c1a52854de088ac4a65dfb0f4951f7f1c1dd14c921133c",
    "abi-evidence.py": "f91a26f06fc094603db49f3d134d2d5d0dad85390f71bbd928f93ce36d5a8fd5",
    "Containerfile.review": "34e42b1237f0c80af9075d467667071181caa8df9e736a0b370dfd242b36c0cc",
    "container-bootstrap.sql": "873428d585b4f7d1426845b059ed32ab473e8f7df04447ee1cc62c07d2c46b1c",
    "postgrest-own-row-fixture.sql": "8aec6abfd78775d4f240b7e7bdaf47169ae752f438edc54698aa4c8c18fa5c1a",
    "seed-owned-markers.sql": "f2ca12e62b6a9bcae605a0123182a5aada164c0620aaba36a36ed2f0d2f9c81c",
    "public-inputs.json": "04c0a91e2476a65ab14bedd828b6afc6a5e1b8d706dbce62acecdbdfd1d9fd34",
}
NODE="node-v24.24.0-linux-x64"
NODE_SHA="e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17"
PNPM_SHA="4c4237b22d6b312b8b40c22fcc2150b0640a24945174529627e9a3d99457d430"
PNPM_BYTES=63469407
PNPM_URL="https://github.com/pnpm/pnpm/releases/download/v10.25.0/pnpm-linuxstatic-x64"
SNAPSHOT={"RUNNER_ENVIRONMENT":"github-hosted","RUNNER_OS":"Linux","RUNNER_ARCH":"X64",
          "ImageOS":"ubuntu24","GITHUB_REPOSITORY":REPO,"GITHUB_REPOSITORY_ID":RID}
DOCKER="/usr/bin/docker"
RING="20261129.29.1"
BUILDX=Path("/usr/libexec/docker/cli-plugins/docker-buildx")
BUILDX_SHA="903090816da68f8bc1a2ff5346dd163a5adacfce4548d003c75df42cd47a9bf4"
BUILDX_COMMIT="334b63fe2bb0f0e89a8fd067704a0d113f57ec25"
SOCKET="unix:///var/run/docker.sock"
LIMIT_ARCHIVE=4*1024*1024*1024
STAGES={"authorization","toolchain","public-fetch","owned-offline-build","public-copy-build","offline-image-validation","summary"}
phase="authorization"


class Refused(ValueError):
    pass


def gate(ok):
    if not ok:
        raise Refused("staging prerequisite not verified")


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def file_hash(path):
    with path.open("rb") as fp:
        return hashlib.file_digest(fp,"sha256").hexdigest()


def owned_file(p,size_max):
    gate(p.is_absolute() and p.resolve(strict=True)==p and not p.is_symlink())
    st=p.lstat()
    gate(stat.S_ISREG(st.st_mode) and not st.st_mode & 0o7022 and st.st_uid in (0,os.geteuid())
         and st.st_nlink>=1 and 0<st.st_size<=size_max)
    return st


def setup_env(root):
    home=root/"home"
    home.mkdir(mode=0o700,exist_ok=True)
    for d in (home/"docker-empty",root/"tmp"):
        d.mkdir(mode=0o700,exist_ok=True)
    return {"PATH":"/usr/bin:/bin","LANG":"C.UTF-8","LC_ALL":"C.UTF-8","TZ":"UTC",
            "HOME":str(home),"TMPDIR":str(root/"tmp"),"DOCKER_CONFIG":str(home/"docker-empty"),
            "GIT_CONFIG_NOSYSTEM":"1","GIT_CONFIG_GLOBAL":"/dev/null","GIT_NO_REPLACE_OBJECTS":"1",
            "GIT_OPTIONAL_LOCKS":"0","CI":"true","NPM_CONFIG_REGISTRY":"https://registry.npmjs.org/",
            "NPM_CONFIG_USERCONFIG":"/dev/null","NPM_CONFIG_GLOBALCONFIG":"/dev/null","NPM_CONFIG_LOGLEVEL":"silent",
            "DOCKER_BUILDKIT":"1"}


def call(args,cwd,env,limit=120,output=None):
    out=subprocess.PIPE if output is None else output
    p=subprocess.run(args,cwd=cwd,env=env,stdin=subprocess.DEVNULL,stdout=out,stderr=subprocess.DEVNULL,
                     timeout=limit,close_fds=True,check=False)
    gate(p.returncode==0)
    return p.stdout


def git(path,env,*arg):
    return call(["/usr/bin/git","-c","core.hooksPath=/dev/null",*arg],path,env,limit=32)


def runner_source():
    e=os.environ
    gate(sys.flags.isolated and sys.flags.dont_write_bytecode and os.uname().machine=="x86_64"
         and os.geteuid()>0 and e.get("ImageVersion")==RING and all(e.get(k)==v for k,v in SNAPSHOT.items()))
    temp=Path(e["RUNNER_TEMP"])
    st=temp.lstat()
    gate(temp.is_absolute() and temp.resolve(strict=True)==temp and stat.S_ISDIR(st.st_mode)
         and st.st_uid==os.geteuid() and not st.st_mode & 0o022)
    return temp


def approval_ref(env,cwd):
    event=Path(os.environ["GITHUB_EVENT_PATH"])
    owned_file(event,2*1024*1024)
    data=json.loads(event.read_bytes())
    tip=os.environ["GITHUB_SHA"]
    gate(re.fullmatch(r"[a-f0-9]{40}",tip) and os.environ["GITHUB_RUN_ATTEMPT"]=="1"
         and os.environ["GITHUB_EVENT_NAME"]=="push" and os.environ["GITHUB_REF"]=="refs/heads/"+BRANCH
         and os.environ["GITHUB_WORKFLOW_SHA"]==tip and os.environ["GITHUB_WORKFLOW_REF"]==REPO+"/"+WORKFLOW+"@refs/heads/"+BRANCH
         and data["created"] is True and data["deleted"] is False and not data["forced"]
         and data["before"]=="0"*40 and data["after"]==tip and str(data["repository"]["id"])==RID)
    gate(git(cwd,env,"rev-parse","HEAD").decode().strip()==tip
         and git(cwd,env,"rev-list","--parents","-n","1",tip).decode().strip().split()==[tip,HEAD]
         and git(cwd,env,"rev-parse",HEAD+"^{tree}").decode().strip()==TREE)
    delta=git(cwd,env,"diff-tree","--no-renames","--name-status","-r",HEAD,tip).decode().splitlines()
    gate(set(delta)=={"A\t"+WORKFLOW,*("A\t"+PREFIX+k for k in set(FROZEN)|{"prepare.py"})})
    for name,digest in FROZEN.items():
        p=cwd/PREFIX/name
        owned_file(p,512*1024)
        b=p.read_bytes()
        gate(sha(b)==digest and b==git(cwd,env,"show",tip+":"+PREFIX+name))
    here=cwd/PREFIX/"prepare.py"
    gate(here==Path(__file__).resolve() and here.read_bytes()==git(cwd,env,"show",tip+":"+PREFIX+"prepare.py"))
    run_id=os.environ["GITHUB_RUN_ID"]
    gate(re.fullmatch(r"[1-9][0-9]{0,19}",run_id))
    return {"commit":tip,"runID":run_id,"runAttempt":"1","workflowSHA":tip,
            "workflowRef":os.environ["GITHUB_WORKFLOW_REF"]}


def load_module(root,name):
    path=root/name
    owned_file(path,512*1024)
    body=path.read_bytes()
    gate(sha(body)==FROZEN[name])
    mod={"__name__":"reviewed_static_stage"}
    exec(compile(body,name,"exec"),mod)
    return mod


def docker(args,root,env,seconds=60,out=None):
    gate(args[0] in {"info","version","pull","image","build","buildx"}
         and not (args[0]=="image" and args[1] not in {"inspect","save"})
         and not (args[0]=="buildx" and args[1:] not in (["version"],["inspect","default"])))
    return call([DOCKER,"--host",SOCKET,*args],root,env,seconds,out)


def image_row(ref,root,env):
    rows=json.loads(docker(["image","inspect",ref],root,env))
    gate(type(rows) is list and len(rows)==1 and rows[0]["Os"]=="linux" and rows[0]["Architecture"]=="amd64")
    return rows[0]


def save(ref,path,root,env):
    with path.open("xb") as fp:
        docker(["image","save","--platform","linux/amd64",ref],root,env,180,fp)
    owned_file(path,LIMIT_ARCHIVE)


def toolchain(root,env):
    for p in (DOCKER,"/usr/bin/git","/usr/bin/readelf","/usr/bin/timeout","/usr/bin/python3",
              "/usr/local/bin/zstd","/usr/lib/x86_64-linux-gnu/libseccomp.so.2"):
        named=Path(p)
        exact=named.resolve(strict=True)
        st=owned_file(exact,128*1024*1024)
        gate(st.st_uid==0 and (p not in ("/usr/local/bin/zstd",DOCKER) or named==exact))
    gate(Path("/var/run/docker.sock").stat().st_uid==0 and stat.S_ISSOCK(Path("/var/run/docker.sock").stat().st_mode))
    vers=json.loads(docker(["version","--format","{{json .}}"],root,env))
    gate(all(x["Version"]=="28.0.4" and x["Os"]=="linux" and x["Arch"]=="amd64" for x in (vers["Client"],vers["Server"]))
         and docker(["info","--format","{{.Driver}}"],root,env).strip()==b"overlay2")
    for folder in ("/usr/local/lib/docker/cli-plugins","/usr/local/libexec/docker/cli-plugins","/usr/lib/docker/cli-plugins"):
        alt=Path(folder)/"docker-buildx"
        gate(not alt.exists() and not alt.is_symlink())
    st=owned_file(BUILDX,68296864)
    gate(st.st_uid==0 and st.st_size==68296864 and file_hash(BUILDX)==BUILDX_SHA)
    b=docker(["buildx","version"],root,env).decode("ascii").strip()
    rev=re.fullmatch(r"github\.com/docker/buildx v0\.39\.1 ([a-f0-9]{7,40})",b)
    gate(rev and BUILDX_COMMIT.startswith(rev.group(1))
         and re.findall(rb"(?m)^Driver:[\t ]*(\S+)[\t ]*$",docker(["buildx","inspect","default"],root,env))==[b"docker"])
    z=call(["/usr/local/bin/zstd","--version"],root,env,15).decode("ascii")
    gate(re.search(r"\bv1\.6\.0\b",z))
    return hashlib.sha256(b.encode()).hexdigest()


class PublicRedirect(urllib.request.HTTPRedirectHandler):
    hosts={"github.com","release-assets.githubusercontent.com","objects.githubusercontent.com","nodejs.org"}

    def redirect_request(self,req,fp,code,msg,hdrs,newurl):
        u=urllib.parse.urlsplit(newurl)
        gate(u.scheme=="https" and u.hostname in self.hosts and u.port is None and not u.username and not u.password
             and not u.fragment and req.get_method()=="GET")
        return super().redirect_request(req,fp,code,msg,hdrs,newurl)


def download(url,dest,wanted,limit,exact=None):
    u=urllib.parse.urlsplit(url)
    gate(u.scheme=="https" and u.hostname in {"nodejs.org","github.com"} and u.port is None
         and not (u.username or u.password or u.query or u.fragment) and re.fullmatch(r"[a-f0-9]{64}",wanted))
    gate(limit<=100*1024*1024 and (exact is None or 0<exact<=limit))
    h=hashlib.sha256()
    count=0
    op=urllib.request.build_opener(urllib.request.ProxyHandler({}),PublicRedirect())
    header={"User-Agent":"Fatimania-Public-Staging","Accept-Encoding":"identity"}
    with op.open(urllib.request.Request(url,headers=header),timeout=25) as source,dest.open("xb") as out:
        gate(source.status==200 and source.headers.get("Content-Encoding","identity")=="identity")
        while data:=source.read(262144):
            count+=len(data)
            gate(count<=limit)
            h.update(data)
            out.write(data)
    gate(0<count and (exact is None or exact==count) and h.hexdigest()==wanted)


def node_leaf(p,target):
    with tarfile.open(p,mode="r:xz") as package:
        rows=[x for x in package if x.name==NODE+"/bin/node"]
        gate(len(rows)==1 and rows[0].type==tarfile.REGTYPE and rows[0].sparse is None and not rows[0].linkname
             and 0<rows[0].size<=176*1024*1024 and rows[0].mode & 0o111 and not rows[0].mode & 0o7000)
        with package.extractfile(rows[0]) as source,target.open("xb") as out:
            shutil.copyfileobj(source,out,length=262144)
        gate(target.stat().st_size==rows[0].size)
    target.chmod(0o500)
    return file_hash(target)


def check_lock(source,env):
    file=source/"pnpm-lock.yaml"
    raw=file.read_text()
    rows=re.findall(r"^\s+resolution: ([^\r\n]+)$",raw,re.M)
    exact=[re.fullmatch(r"\{integrity: (sha512-[A-Za-z0-9+/]+={0,2})\}",x) for x in rows]
    gate(git(source,env,"hash-object","pnpm-lock.yaml").decode().strip()==LOCK and len(rows)==599
         and all(x and len(base64.b64decode(x.group(1)[7:],validate=True))==64 for x in exact)
         and not re.search(r"^\s*(tarball|repo|directory|patchedDependencies|overrides):",raw,re.M))


def sandbox_no_network():
    # No privilege or mount/network namespace changes. Applies only to this disposable child.
    libc=ctypes.CDLL(None,use_errno=True)
    libc.prctl.restype=ctypes.c_int
    gate(libc.prctl(38,1,0,0,0)==0) # PR_SET_NO_NEW_PRIVS
    lib=ctypes.CDLL("/usr/lib/x86_64-linux-gnu/libseccomp.so.2",use_errno=True)
    lib.seccomp_init.argtypes=[ctypes.c_uint32]
    lib.seccomp_init.restype=ctypes.c_void_p
    lib.seccomp_syscall_resolve_name.argtypes=[ctypes.c_char_p]
    lib.seccomp_syscall_resolve_name.restype=ctypes.c_int
    lib.seccomp_rule_add.argtypes=[ctypes.c_void_p,ctypes.c_uint32,ctypes.c_int,ctypes.c_uint]
    lib.seccomp_load.argtypes=[ctypes.c_void_p]
    lib.seccomp_release.argtypes=[ctypes.c_void_p]
    ctx=lib.seccomp_init(0x7fff0000)
    gate(ctx)
    try:
        blocked=("socket","socketpair","connect","bind","listen","accept","accept4","sendto","sendmsg","sendmmsg",
                 "recvfrom","recvmsg","recvmmsg","io_uring_setup","io_uring_enter","io_uring_register",
                 "ptrace","process_vm_readv","process_vm_writev","bpf","setns","unshare","pidfd_getfd")
        for name in blocked:
            number=lib.seccomp_syscall_resolve_name(name.encode())
            gate(number>=0 and lib.seccomp_rule_add(ctx,0x00050000|errno.EPERM,number,0)==0)
        gate(lib.seccomp_load(ctx)==0 and libc.prctl(39,0,0,0,0)==1) # PR_GET_NO_NEW_PRIVS
    finally:
        lib.seccomp_release(ctx)
    import socket
    try:
        with socket.socket(socket.AF_INET,socket.SOCK_STREAM):
            raise Refused("network syscall did not fail closed")
    except OSError as e:
        gate(e.errno==errno.EPERM)


def normalize_mtimes(root,epoch):
    for path in sorted(root.rglob("*"),reverse=True):
        os.utime(path,(epoch,epoch),follow_symlinks=False)
    os.utime(root,(epoch,epoch),follow_symlinks=False)

def compile_lane(meta,env):
    root,source,reviewed,assets,node,pnpm,store,helper,context=map(Path,meta["paths"])
    stage=reviewed/"stage-assemble.py"
    gate(file_hash(stage)==FROZEN["stage-assemble.py"])
    call(["/usr/bin/python3","-I","-B",str(stage),"--source",str(source),"--reviewed",str(reviewed),
          "--public-pins",str(reviewed/"public-inputs.json"),"--assets",str(assets),"--node",str(node),"--node-sha",meta["node"],
          "--pnpm",str(pnpm),"--store",str(store),"--helper",str(helper),"--helper-sha",meta["helper"],"--out",str(context)],
         root,{**env,**SNAPSHOT,"RUNNER_TEMP":os.environ["RUNNER_TEMP"]},650)
    app=context/"payload/fatimania/apps/api"
    gateway=app/"dist/app.js"
    owned_file(gateway,8*1024*1024)
    call([str(node),"--check",str(gateway)],app,env,25)
    deps={"@hono/node-server":"2.1.11","@supabase/supabase-js":"2.120.0","hono":"5.0.2","zod":"4.6.7"}
    tests=('const pkgs='+json.dumps(deps)+'; import fs from "node:fs"; import path from "node:path";'
           'import {fileURLToPath} from "node:url";const root=process.cwd();'
           'for(const [name,ver] of Object.entries(pkgs)){const direct=fs.realpathSync(path.join(root,"node_modules",name));'
           ' const found=fileURLToPath(import.meta.resolve(name));'
           ' if(!found.startsWith(direct+"/")||!fs.statSync(found).isFile()||'
           ' JSON.parse(fs.readFileSync(path.join(direct,"package.json"),"utf8")).version!==ver)process.exit(8);}')
    call([str(node),"--input-type=module","--eval",tests],app,env,30)
    normalize_mtimes(context,meta["epoch"])
    return {"appDistSHA256":file_hash(gateway),"directProductionNodes":4,"offlineSyscallFence":True,"honoStarted":False}


def provider_free_validate(meta,env):
    root,context,base,donor,final,verified=map(Path,meta["verifyPaths"])
    v=load_module(verified,"verify-build.py")
    spec=load_module(verified,"abi-evidence.py")
    approval={"imageID":meta["imageID"],"stageReceiptSHA256":file_hash(context/"payload/stage-receipt.json"),
              "controlToolSHA256":meta["helper"]}
    with spec["Archive"](base,v["BASE"],v,index_fs=True) as b:
        with spec["Archive"](donor,v["DONOR"],v,index_fs=True) as p:
            helper,physical=p.read_file(spec["CONTROL"],16*1024*1024,exact_regular=True)
        gate(physical==spec["CONTROL"] and sha(helper)==meta["helper"])
        with final.open("rb") as fp:
            witness=v["verify_contents"](fp,b.config,approval)
        scratch=root/"abi"
        scratch.mkdir(mode=0o700)
        abi=spec["elf_closure"](scratch,b,helper,Path("/usr/bin/readelf"))
    return {**witness,"classicArchiveSHA256":file_hash(final),"elf":abi,"offlineSyscallFence":True}


def child(which,state):
    temp=runner_source()
    owned_file(state,16384)
    root=state.parent
    gate(root.parent==temp and root.name.startswith("fatimania-t004-public-") and root.stat().st_uid==os.geteuid()
         and stat.S_ISDIR(root.stat().st_mode) and root.stat().st_mode & 0o777==0o700)
    meta=json.loads(state.read_bytes())
    env=setup_env(root)
    gate(which in {"compile","verify"})
    sandbox_no_network()
    result=(compile_lane if which=="compile" else provider_free_validate)(meta,env)
    print(json.dumps(result,sort_keys=True))


def run_child(which,state,root,env,seconds):
    data=call(["/usr/bin/python3","-I","-B",str(Path(__file__).resolve()),which,str(state)],root,
              {**env,**SNAPSHOT,"ImageVersion":RING,"RUNNER_TEMP":os.environ["RUNNER_TEMP"]},seconds)
    gate(0<len(data)<=16384)
    return json.loads(data)


def main():
    global phase
    temp=runner_source()
    cwd=Path(os.environ["GITHUB_WORKSPACE"])
    gate(cwd.is_absolute() and cwd.resolve(strict=True)==cwd)
    summary=Path(os.environ["GITHUB_STEP_SUMMARY"])
    gate(summary.is_absolute() and summary.resolve(strict=False)==summary and summary.is_relative_to(temp)
         and not summary.is_symlink())
    with tempfile.TemporaryDirectory(prefix="fatimania-t004-public-",dir=temp) as d:
        root=Path(d)
        env=setup_env(root)
        source_run=approval_ref(env,cwd)
        reviewed=cwd/PREFIX
        v=load_module(reviewed,"verify-build.py")
        spec=load_module(reviewed,"abi-evidence.py")
        phase="toolchain"
        buildx_sha=toolchain(root,env)
        phase="public-fetch"
        source=root/"source"
        git(root,env,"clone","--local","--no-hardlinks","--no-checkout",str(cwd),str(source))
        git(source,env,"checkout","--detach",HEAD)
        check_lock(source,env)
        epoch=int(git(source,env,"show","-s","--format=%ct",HEAD).decode().strip())
        gate(1600000000<epoch<2000000000)
        node_tar=root/(NODE+".tar.xz")
        download("https://nodejs.org/dist/v24.24.0/"+NODE+".tar.xz",node_tar,NODE_SHA,80*1024*1024)
        node=root/"node"
        node_sha=node_leaf(node_tar,node)
        pnpm=root/"pnpm"
        download(PNPM_URL,pnpm,PNPM_SHA,PNPM_BYTES,PNPM_BYTES)
        pnpm.chmod(0o500)
        assets=root/"assets"
        assets.mkdir(mode=0o700)
        public=v["strict_json"]((reviewed/"public-inputs.json").read_bytes())
        gate(len(public["archiveAssets"])==8)
        for item in public["archiveAssets"]:
            path=assets/item["path"]
            gate(path.is_relative_to(assets) and all(part not in ("..",".") for part in Path(item["path"]).parts))
            path.parent.mkdir(mode=0o700,parents=True,exist_ok=True)
            download(item["url"],path,item["sha256"],item["size"],item["size"])
        # Bounded public lock-only fetch with lifecycle disabled. The private store is
        # consumed in the no-socket offline child, never published.
        store=root/"pnpm-store"
        call([str(pnpm),"fetch","--ignore-scripts","--ignore-pnpmfile","--store-dir",str(store)],
             source,{**env,"PATH":str(root)+":"+env["PATH"]},360)
        check_lock(source,env)
        images=public["images"]
        imports={}
        for k in ("finalRuntimeBase","controlToolOnlyDonor"):
            image=images[k]
            ref=image["repo"]+"@"+image["manifest"]
            docker(["pull","--platform","linux/amd64",ref],root,env,210)
            info=image_row(ref,root,env)
            official,leaf=image["repo"].split("/",1)[1],image["repo"].split("/")[-1]
            spellings={s+"@"+image["manifest"] for s in (image["repo"],official,leaf,"index.docker.io/"+official)}
            gate(info["Id"]==image["config"] and set(info["RepoDigests"]) & spellings)
            target=root/(k+".tar")
            save(info["Id"],target,root,env)
            imports[k]=target
        base=imports["finalRuntimeBase"]
        donor=imports["controlToolOnlyDonor"]
        # A static donor byte read, not a PostgreSQL container or helper execution.
        with spec["Archive"](donor,v["DONOR"],v,index_fs=True) as p:
            helper_bytes,physical=p.read_file(spec["CONTROL"],16*1024*1024,exact_regular=True)
        gate(physical==spec["CONTROL"])
        helper=root/"pg_controldata"
        with helper.open("xb") as fp:
            fp.write(helper_bytes)
        ctx=temp/("fatimania-t004-build-"+os.urandom(12).hex())
        gate(not ctx.exists())
        meta={"paths":[str(x) for x in (root,source,reviewed,assets,node,pnpm,store,helper,ctx)],
              "node":node_sha,"helper":sha(helper_bytes),"epoch":epoch}
        stage_state=root/"stage-private.json"
        stage_state.write_text(json.dumps(meta))
        phase="owned-offline-build"
        try:
            app=run_child("compile",stage_state,root,env,700)
            gate(app["offlineSyscallFence"] is True and app["directProductionNodes"]==4 and app["honoStarted"] is False)
            phase="public-copy-build"
            recipe=ctx/"Containerfile.review"
            gate(file_hash(recipe)==FROZEN["Containerfile.review"] and sorted(p.name for p in ctx.iterdir())==["Containerfile.review","payload"])
            iid=root/"image.id"
            # Local default builder, two official FROM pins and two COPYs. --network=none
            # constrains RUN (none present), not daemon registry controls. The daemon is
            # still inside the explicitly permitted public staging phase.
            docker(["build","--pull=false","--network=none","--platform","linux/amd64","--iidfile",str(iid),
                    "--build-arg","SOURCE_DATE_EPOCH="+str(epoch),"--quiet","--file",str(recipe),str(ctx)],root,env,330)
            owned_file(iid,129)
            img=iid.read_text().strip()
            gate(re.fullmatch("sha256:[a-f0-9]{64}",img) and img not in (v["BASE"],v["DONOR"]) and image_row(img,root,env)["Id"]==img)
            final=root/"image-local.tar"
            save(img,final,root,env)
            phase="offline-image-validation"
            meta.update({"verifyPaths":[str(x) for x in (root,ctx,base,donor,final,reviewed)],"imageID":img})
            stage_state.write_text(json.dumps(meta))
            result=run_child("verify",stage_state,root,env,330)
            known=image_row(img,root,env)["RootFS"]["Layers"]
            gate(result["imageID"]==img and result["layers"]==known and result["offlineSyscallFence"] is True
                 and result["elf"]["dynamicLoaderRan"] is False)
            receipt={"schema":"fatimania-staging-observation-v1","sourceHead":HEAD,"qaRun":source_run,
                     "sourceDateEpoch":epoch,"runnerImage":RING,"nodeBinarySHA256":node_sha,
                     "recipeSHA256":FROZEN["Containerfile.review"],"buildxVersionDigest":buildx_sha,"buildxSHA256":BUILDX_SHA,
                     "compiledApi":app,**result,"stagingOnly":True,"runtimeApproved":False,"providerRan":False,
                     "publishedArchive":False,"reproducibleRebuildVerified":False}
        finally:
            # Only own fresh context. No daemon prune or image publishing. Runner disposal
            # removes its local image store; no container or volume was ever requested.
            if ctx.exists():
                gate(ctx.parent==temp and ctx.is_dir() and not ctx.is_symlink() and ctx.stat().st_uid==os.geteuid())
                shutil.rmtree(ctx)
    phase="summary"
    with summary.open("a",encoding="utf8") as out:
        fence=chr(96)*3
        out.write("## Fatimania public staging only\n\n"+
                  fence+"json\n"+json.dumps(receipt,indent=2,sort_keys=True)+"\n"+fence+"\n")


if __name__=="__main__":
    try:
        if len(sys.argv)==1:
            main()
        else:
            gate(len(sys.argv)==3)
            child(sys.argv[1],Path(sys.argv[2]))
    except Exception:
        print("BLOCKED: public stage "+(phase if phase in STAGES else "authorization"),file=sys.stderr)
        raise SystemExit(2)
