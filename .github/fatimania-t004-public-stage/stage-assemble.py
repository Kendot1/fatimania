#!/usr/bin/env python3
"""Assemble a reviewed T004 Docker build context from already-staged, pinned inputs.

No Docker, provider, account, external package fetch, Git write, or host service action.
Future use only on the approved GitHub-hosted ephemeral staging job.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import posixpath
import re
import shutil
import stat
import subprocess
import sys
import tarfile
import tempfile

HEAD = "3b84583dcd1457cd7f035c9e1d4561b73a4a53b6"
LOCK = "cf299a2329eb52015af8f1ee200c7a41bad7be17"
TREE = "8ccf15e7d2cac551fcde88b786d84223eed2dfcb"
PNPM_SHA = "4c4237b22d6b312b8b40c22fcc2150b0640a24945174529627e9a3d99457d430"
PNPM_BYTES = 63469407
PUBLIC_SHA = "04c0a91e2476a65ab14bedd828b6afc6a5e1b8d706dbce62acecdbdfd1d9fd34"
SERVER_META = "9d128f3e251c160fb30263d4735d6e73c13187a0"
BOOT_STRICT = {
    "Containerfile.review": "34e42b1237f0c80af9075d467667071181caa8df9e736a0b370dfd242b36c0cc",
    "container-bootstrap.sql": "873428d585b4f7d1426845b059ed32ab473e8f7df04447ee1cc62c07d2c46b1c",
    "postgrest-own-row-fixture.sql": "8aec6abfd78775d4f240b7e7bdaf47169ae752f438edc54698aa4c8c18fa5c1a",
    "seed-owned-markers.sql": "f2ca12e62b6a9bcae605a0123182a5aada164c0620aaba36a36ed2f0d2f9c81c",
    "fixture-supervisor.mjs": "7c1a0c003b888586816451023bb9f07b20f8dc84b0de68efc687cb34d4e5959f",
}
STAGE_GROUPS = {"database", "auth", "rest", "mail"}
ARCHIVE_MAX = 1024 * 1024 * 1024
FILE_MAX = 280 * 1024 * 1024
BASE_ENV = {"PATH": "/usr/bin:/bin", "LANG": "C.UTF-8", "TZ": "UTC", "GIT_CONFIG_NOSYSTEM": "1",
            "GIT_CONFIG_GLOBAL": "/dev/null", "GIT_OPTIONAL_LOCKS": "0", "GIT_NO_REPLACE_OBJECTS": "1", "NPM_CONFIG_USERCONFIG": "/dev/null",
            "NPM_CONFIG_GLOBALCONFIG": "/dev/null", "NPM_CONFIG_LOGLEVEL": "silent", "CI": "true"}


class Blocked(RuntimeError):
    pass


def ck(ok, reason):
    if not ok:
        raise Blocked(reason)


def owned(path, want_dir=False):
    ck(path.is_absolute() and path.resolve(strict=True) == path and not path.is_symlink(),
       "noncanonical staging path")
    s = path.lstat()
    ck(s.st_uid in {0, os.geteuid()} and not s.st_mode & 0o022
       and (stat.S_ISDIR(s.st_mode) if want_dir else stat.S_ISREG(s.st_mode) and s.st_nlink == 1),
       "untrusted staging input ownership/type")
    return s


def digest(path, expected, size=None, limit=None):
    ck(re.fullmatch(r"[a-f0-9]{64}", expected), "invalid immutable digest")
    old = owned(path)
    ck((size is None or old.st_size == size) and (limit is None or 0 < old.st_size <= limit),
       "unexpected artifact byte count")
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_CLOEXEC | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as source:
        ck(os.fstat(fd) == old, "staging object changed concurrent to open")
        ck(hashlib.file_digest(source, "sha256").hexdigest() == expected, "staging input digest mismatch")
        after = os.fstat(fd)
        ck((old.st_dev, old.st_ino, old.st_size, old.st_mtime_ns, old.st_ctime_ns)
           == (after.st_dev, after.st_ino, after.st_size, after.st_mtime_ns, after.st_ctime_ns),
           "artifact pin changed during read")


def byte_fingerprint(st):
    return (st.st_dev, st.st_ino, st.st_mode, st.st_uid, st.st_nlink, st.st_size, st.st_mtime_ns, st.st_ctime_ns)


def checked_bytes(path, expected, limit):
    st = owned(path)
    ck(0 < st.st_size <= limit, "approved small input exceeds size")
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_CLOEXEC | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as source:
        ck(byte_fingerprint(os.fstat(fd)) == byte_fingerprint(st), "approved input changed before copying")
        data = source.read(limit + 1)
        ck(len(data) == st.st_size and hashlib.sha256(data).hexdigest() == expected
           and byte_fingerprint(os.fstat(fd)) == byte_fingerprint(st), "approved byte snapshot did not verify")
    return data


def verify_origin():
    env = os.environ
    ck(sys.platform == "linux" and os.uname().machine == "x86_64" and os.geteuid() != 0
       and env.get("RUNNER_ENVIRONMENT") == "github-hosted" and env.get("RUNNER_OS") == "Linux"
       and env.get("RUNNER_ARCH") == "X64" and env.get("ImageOS") == "ubuntu24"
       and env.get("GITHUB_REPOSITORY") == "Kendot1/fatimania"
       and env.get("GITHUB_REPOSITORY_ID") == "1491510293", "not the intended disposable staging VM")
    temp = Path(env.get("RUNNER_TEMP", "."))
    owned(temp, True)
    ck(temp.stat().st_uid == os.geteuid(), "runner scratch not owned")
    return temp


def safe_name(raw):
    name = PurePosixPath(raw)
    ck(not name.is_absolute() and ".." not in name.parts and "\\" not in raw
       and not re.search(r"[\x00-\x1f\x7f]", raw) and len(str(name)) < 440, "unsafe artifact path")
    return str(name)


def relative_link(source, target):
    ck(target and not posixpath.isabs(target) and "\\" not in target
       and not re.search(r"[\x00-\x1f\x7f]", target), "unsafe archive link bytes")
    rel = posixpath.normpath(posixpath.join(posixpath.dirname(source), target))
    ck(rel not in {".", ".."} and not rel.startswith("../"), "artifact link escapes namespace")
    return rel


def write_new(dst, raw, mode=0o644):
    with dst.open("xb") as f:
        if isinstance(raw, bytes):
            f.write(raw)
        else:
            shutil.copyfileobj(raw, f, length=262144)
    dst.chmod(mode)


def safe_unpack(archive, expected, size, output, temp):
    ck(owned(Path("/usr/local/bin/zstd")).st_uid == 0, "zstd is not runner-owned")
    tar_path = temp / ("unpacked-" + output.name + ".tar")
    fd = os.open(archive, os.O_RDONLY | os.O_NOFOLLOW | os.O_CLOEXEC | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as source, tar_path.open("xb") as target:
        before = os.fstat(fd)
        ck(stat.S_ISREG(before.st_mode) and before.st_size == size
           and hashlib.file_digest(source, "sha256").hexdigest() == expected, "archive changed before decode")
        source.seek(0)
        proc = subprocess.Popen(["/usr/bin/timeout", "--signal=KILL", "120s", "/usr/local/bin/zstd", "-q", "-d", "-c"],
                                stdin=source, stdout=subprocess.PIPE,
                                stderr=subprocess.DEVNULL, env=BASE_ENV, cwd=temp, close_fds=True)
        try:
            total = 0
            while part := proc.stdout.read(262144):
                total += len(part)
                ck(total <= ARCHIVE_MAX, "oversized archive expansion")
                target.write(part)
            ck(proc.wait(timeout=10) == 0 and total > 1024, "archive decoder did not verify")
            after = os.fstat(fd)
            ck((before.st_size, before.st_mtime_ns, before.st_ctime_ns)
               == (after.st_size, after.st_mtime_ns, after.st_ctime_ns), "archive changed during decode")
        finally:
            if proc.poll() is None:
                proc.kill()
                proc.wait(timeout=10)
            proc.stdout.close()
    output.mkdir(mode=0o755)
    try:
        with tarfile.open(tar_path, mode="r:") as tf:
            entries = {}
            for m in tf:
                name = safe_name(m.name)
                if name == ".":
                    ck(m.isdir(), "invalid relative archive root")
                    continue
                ck(len(entries) < 50000 and name not in entries and not m.mode & 0o7000,
                   "duplicate/privileged/excess archive entry")
                ck(m.isdir() or m.isfile() or m.issym() or m.islnk(), "non-data archive entry")
                ck(not m.isfile() or 0 <= m.size <= FILE_MAX, "archive member exceeds reviewed size")
                if m.issym():
                    relative_link(name, m.linkname)
                if m.islnk():
                    ck(safe_name(m.linkname) != ".", "invalid archive hard link")
                entries[name] = m
            ck("bin" in entries and entries["bin"].isdir(), "not the expected native root layout")
            for name in entries:
                for parent in PurePosixPath(name).parents:
                    ps = str(parent)
                    ck(ps == "." or ps not in entries or entries[ps].isdir(), "archive path through a link")
            for name, m in sorted(entries.items()):
                p = output / name
                if m.isdir():
                    p.mkdir(mode=0o755, parents=True, exist_ok=True)
                elif m.isfile() or m.islnk():
                    original = m if m.isfile() else entries.get(safe_name(m.linkname))
                    ck(original is not None and original.isfile(), "archive hard link lacks a safe direct source")
                    p.parent.mkdir(mode=0o755, parents=True, exist_ok=True)
                    with tf.extractfile(original) as item:
                        write_new(p, item, 0o755 if original.mode & 0o111 else 0o644)
            for name, m in entries.items():
                if m.issym():
                    p = output / name
                    p.parent.mkdir(mode=0o755, parents=True, exist_ok=True)
                    p.symlink_to(m.linkname)
            for name, m in entries.items():
                if m.issym():
                    ck((output / name).resolve(strict=True).is_relative_to(output), "archive link target not internal")
    finally:
        tar_path.unlink()


def call(args, cwd, env=BASE_ENV, timeout=300, capture=True):
    r = subprocess.run(args, cwd=cwd, env=env, timeout=timeout, stdin=subprocess.DEVNULL,
                       stdout=subprocess.PIPE if capture else subprocess.DEVNULL,
                       stderr=subprocess.DEVNULL, check=False, close_fds=True)
    ck(r.returncode == 0, "trusted stage tool did not complete")
    return r.stdout


def git(repo, *args):
    return call(["/usr/bin/git", *args], cwd=repo, timeout=30)


def exact_checkout(repo):
    owned(repo, True)
    ck(git(repo, "rev-parse", "HEAD").decode("ascii").strip() == HEAD
       and git(repo, "rev-parse", HEAD + "^{tree}").decode("ascii").strip() == TREE,
       "wrong approved app source commit/tree")
    ck(git(repo, "rev-parse", HEAD + ":pnpm-lock.yaml").decode("ascii").strip() == LOCK
       and git(repo, "rev-parse", HEAD + ":apps/api/package.json").decode("ascii").strip() == SERVER_META,
       "wrong approved dependency lock or API package")
    allowed = ["package.json", "pnpm-workspace.yaml", "pnpm-lock.yaml", "apps/api/package.json",
               "apps/api/tsconfig.json", "apps/api/src", "apps/web/package.json"]
    rows = git(repo, "ls-tree", "-r", "-z", HEAD, "--", *allowed).split(b"\x00")
    source = {}
    for row in rows:
        if not row:
            continue
        k, file = row.decode("utf8").split("\t", 1)
        file = safe_name(file)
        ck(k.startswith("100644 blob ") and (file in allowed or file.startswith("apps/api/src/")),
           "unsafe exact application source entry")
        b = git(repo, "cat-file", "blob", k.rsplit(" ", 1)[1])
        source[file] = b
    ck(set(allowed) - {"apps/api/src"} <= set(source)
       and "apps/api/src/app.ts" in source and "apps/api/src/middleware/auth.ts" in source,
       "incomplete exact app input")
    return source


def make_source(base, files):
    base.mkdir(mode=0o755)
    for name, raw in files.items():
        p = base / name
        p.parent.mkdir(mode=0o755, parents=True, exist_ok=True)
        write_new(p, raw)


def local_tools(node, node_sha, pnpm, store, temp):
    digest(node, node_sha, limit=180 * 1024 * 1024)
    owned(store, True)
    digest(pnpm, PNPM_SHA, PNPM_BYTES)
    ck(not node.is_symlink() and os.access(node, os.X_OK) and os.access(pnpm, os.X_OK),
       "reviewed native Node/pnpm tools absent")
    ck(call([str(node), "--version"], temp).strip() == b"v24.24.0"
       and call([str(pnpm), "--version"], temp).strip() == b"10.25.0", "incorrect staged Node or pnpm version")
    return [str(pnpm), "--filter", "api", "install", "--offline", "--frozen-lockfile", "--ignore-scripts",
            "--ignore-pnpmfile", "--package-import-method=copy", "--store-dir", str(store)]


def portable_copy(source, dest):
    def skip(dir_name, children):
        return [n for n in children if n in {".git", ".bin", ".modules.yaml", ".pnpm-workspace-state-v1.json", ".DS_Store"}]
    shutil.copytree(source, dest, symlinks=True, ignore=skip)


def app_payload(args, work, final, source):
    cmd = local_tools(args.node, args.node_sha, args.pnpm, args.store, work)
    build = work / "build"
    prod = work / "prod"
    make_source(build, source)
    make_source(prod, source)
    home = work / "builder-home"
    home.mkdir(mode=0o700)
    env = {**BASE_ENV, "HOME": str(home), "TMPDIR": str(work),
           "PATH": str(args.node.parent) + ":" + BASE_ENV["PATH"]}
    call(cmd, build, env, capture=False)
    ts = (build / "apps/api/node_modules/typescript/bin/tsc").resolve(strict=True)
    ck(ts.is_relative_to(build) and ts.is_file(), "TypeScript compiler not from frozen closure")
    call([str(args.node), str(ts), "--project", "tsconfig.json"], build / "apps/api", env, capture=False)
    ck((build / "apps/api/dist/app.js").is_file(), "the original Hono app did not build")
    ck((build / "pnpm-lock.yaml").read_bytes() == source["pnpm-lock.yaml"], "build lock bytes changed")
    call(cmd + ["--prod"], prod, env, capture=False)
    ck((prod / "pnpm-lock.yaml").read_bytes() == source["pnpm-lock.yaml"], "production lock bytes changed")
    target = final / "fatimania" / "apps/api"
    target.mkdir(mode=0o755, parents=True)
    write_new(target / "package.json", source["apps/api/package.json"])
    portable_copy(build / "apps/api/dist", target / "dist")
    # Preserve the standard pnpm workspace-relative symlink shape exactly; no pnpm re-resolve/deploy.
    portable_copy(prod / "node_modules/.pnpm", final / "fatimania/node_modules/.pnpm")
    portable_copy(prod / "apps/api/node_modules", target / "node_modules")


def enumerate_sealed(root):
    rows = []
    for p in sorted(root.rglob("*")):
        rel = safe_name(p.relative_to(root).as_posix())
        s = p.lstat()
        ck(not s.st_mode & 0o7000, "unexpected privilege bit")
        if p.is_symlink():
            dst = os.readlink(p)
            relative_link(rel, dst)
            ck(p.resolve(strict=True).is_relative_to(root), "runtime link not internal")
            rows.append([rel, "link", dst])
        elif stat.S_ISREG(s.st_mode):
            ck(s.st_nlink == 1 and s.st_size <= FILE_MAX, "unexpected fixture file")
            private_exec = bool(s.st_mode & 0o111)
            p.chmod(0o755 if private_exec else 0o644)
            with p.open("rb") as f:
                value = hashlib.file_digest(f, "sha256").hexdigest()
            rows.append([rel, "file", value, s.st_size, 0o755 if private_exec else 0o644])
        else:
            ck(stat.S_ISDIR(s.st_mode), "non-data payload object")
            p.chmod(0o755)
            rows.append([rel, "dir", 0o755])
    return rows


def main():
    os.umask(0o022)
    parser = argparse.ArgumentParser()
    for option in ("source", "reviewed", "public-pins", "assets", "node", "pnpm", "store", "helper", "out"):
        parser.add_argument("--" + option, type=Path, required=True)
    parser.add_argument("--helper-sha", required=True)
    parser.add_argument("--node-sha", required=True)
    args = parser.parse_args()
    temp = verify_origin()
    ck(args.out.is_absolute() and args.out.parent.resolve(strict=True) == args.out.parent
       and args.out.parent == temp and re.fullmatch(r"fatimania-t004-build-[a-f0-9]{24}", args.out.name),
       "output must be fresh owned GitHub staging scratch")
    owned(args.reviewed, True)
    owned(args.assets, True)
    public = json.loads(checked_bytes(args.public_pins, PUBLIC_SHA, 32768))
    sealed_sources = {name:checked_bytes(args.reviewed / name, h, 65536) for name,h in BOOT_STRICT.items()}
    digest(args.helper, args.helper_sha, limit=16 * 1024 * 1024)
    ck(args.helper.name == "pg_controldata", "not the reviewed helper basename")
    assets = public["archiveAssets"]
    ck(len(assets) == 8 and {(a["service"],a["kind"]) for a in assets}
       == {(s,k) for s in STAGE_GROUPS for k in ("archive","manifest")}, "incorrect review asset set")
    for a in assets:
        p = args.assets / safe_name(a["path"])
        digest(p, a["sha256"], a["size"])
    source = exact_checkout(args.source)
    args.out.mkdir(mode=0o700)
    try:
        out = args.out / "payload"
        out.mkdir(mode=0o755)
        native = out / "native"
        native.mkdir(mode=0o755)
        for f, raw in sealed_sources.items():
            write_new((args.out if f == "Containerfile.review" else out) / f, raw)
        with tempfile.TemporaryDirectory(prefix="f003-stage-", dir=temp) as office:
            work = Path(office)
            for a in assets:
                if a["kind"] == "archive":
                    safe_unpack(args.assets / a["path"], a["sha256"], a["size"], native / a["service"], work)
            app_payload(args, work, out, source)
        entries = enumerate_sealed(out)
        ck(len(entries) > 25 and len(entries) < 75000, "unexpected reviewed runtime file cardinality")
        manifest = {"schema":"fatimania-t004-stage-v2", "head":HEAD, "lockBlob":LOCK,
                    "helperSHA256":args.helper_sha, "files":entries}
        write_new(out / "stage-receipt.json", json.dumps(manifest,ensure_ascii=True,separators=(",",":")).encode()+b"\n")
        print("STAGED: four pinned distributions and exact locked Hono bundle; no Docker or provider.")
    except BaseException:
        shutil.rmtree(args.out)
        raise


if __name__ == "__main__":
    try:
        main()
    except (Blocked, OSError, KeyError, ValueError, TypeError, tarfile.TarError, subprocess.SubprocessError):
        print("BLOCKED: exact isolated payload staging prerequisites did not verify.", file=sys.stderr)
        raise SystemExit(2)
