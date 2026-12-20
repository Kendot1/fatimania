#!/usr/bin/env python3
"""Read-only reviewer for one previous classic Moby archive plus independent input pins.

Loaded by exact hash from launch-owned.py. No extraction, signing, Docker calls, dependency
fetch, archived code execution, workflow approval, or archive import.
"""
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import PurePosixPath
import posixpath
import re
import stat
import tarfile

HEX = r"[0-9a-f]{64}"
DIGEST = r"sha256:" + HEX
BASE = "sha256:98f9bb5782a822b7a796239bc6f7d3d649566e92eaa07bdd0ba0abbd7539b634"
DONOR = "sha256:41bd62b1c39c6fc5d2d7d29f684f5a0039f7ffecd215e31a92a807494c201b09"
RECIPE = "34e42b1237f0c80af9075d467667071181caa8df9e736a0b370dfd242b36c0cc"
PUBLIC = "04c0a91e2476a65ab14bedd828b6afc6a5e1b8d706dbce62acecdbdfd1d9fd34"
HEAD = "3b84583dcd1457cd7f035c9e1d4561b73a4a53b6"
TREE = "8ccf15e7d2cac551fcde88b786d84223eed2dfcb"
LOCK = "cf299a2329eb52015af8f1ee200c7a41bad7be17"
RUN_SRC = "7c1a0c003b888586816451023bb9f07b20f8dc84b0de68efc687cb34d4e5959f"
BLOB = "blobs/sha256/"
ROOT = "opt/t004"
PAYLOAD = ROOT + "/payload"
SEAL_FILE = PAYLOAD + "/stage-receipt.json"
HELPER = ROOT + "/bin/pg_controldata"
ARM = ["/usr/local/bin/node", "/" + PAYLOAD + "/fixture-supervisor.mjs"]
BASE_ENV = [
    "PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
    "NODE_VERSION=24.24.0", "YARN_VERSION=1.22.22",
]
ADDED_ENV = ["HOME=/fixture/home", "TMPDIR=/fixture/tmp", "LANG=C.UTF-8"]
DIR = ("dir", 0o755)
FILE_MAX = 280 * 1024 * 1024
RECEIPT_MAX = 32 * 1024 * 1024
LAYER_MAX = 3 * 1024 * 1024 * 1024
ARCHIVE_MAX = 4 * 1024 * 1024 * 1024


class BuildBlocked(ValueError):
    pass


def gate(ok):
    if not ok:
        raise BuildBlocked("independent build/image receipt did not verify")


def fingerprint(st):
    return (st.st_dev, st.st_ino, st.st_mode, st.st_nlink, st.st_uid, st.st_size, st.st_mtime_ns, st.st_ctime_ns)


@contextmanager
def sealed_file(path, limit):
    gate(path.is_absolute() and path.resolve(strict=True) == path and not path.is_symlink())
    before = path.lstat()
    gate(stat.S_ISREG(before.st_mode) and before.st_nlink == 1 and 0 < before.st_size <= limit
         and before.st_uid in (0, os.geteuid()) and not before.st_mode & 0o7022)
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_CLOEXEC | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as fp:
        gate(fingerprint(os.fstat(fd)) == fingerprint(before))
        yield fp
        gate(fingerprint(os.fstat(fd)) == fingerprint(before))


def hash_bytes(data):
    return hashlib.sha256(data).hexdigest()


def strict_json(data):
    def unique(pairs):
        d = dict(pairs)
        gate(len(d) == len(pairs) and len({key.casefold() for key,_ in pairs}) == len(pairs))
        return d

    def constant(_):
        raise BuildBlocked("non-JSON number")

    return json.loads(data.decode("utf8"), object_pairs_hook=unique, parse_constant=constant)


def read_pinned(path, digest, limit):
    gate(re.fullmatch(HEX, digest) is not None)
    with sealed_file(path, limit) as fp:
        data = fp.read(limit + 1)
        gate(0 < len(data) <= limit and hash_bytes(data) == digest)
    return data


def approved_inputs(path, wanted_sha, runner):
    a = strict_json(read_pinned(path, wanted_sha, 16384))
    constants = {"schema":"fatimania-t004-independent-assembly-v2", "repositoryID":"1491510293",
                 "head":HEAD, "tree":TREE, "lockBlob":LOCK, "containerfileSHA256":RECIPE, "publicPinsSHA256":PUBLIC,
                 "baseImageID":BASE, "donorImageID":DONOR, "dockerVersion":"28.0.4", "driver":"overlay2"}
    derived = {"runner", "stageReceiptSHA256", "controlToolSHA256", "imageID", "archiveSHA256"}
    gate(type(a) is dict and set(a) == set(constants) | derived
         and all(a[k] == value for k,value in constants.items()) and a["runner"] == runner)
    patterns = {"runID":r"[1-9][0-9]{0,19}", "runAttempt":r"[1-9][0-9]{0,5}", "runCommit":r"[0-9a-f]{40}",
                "workflowSHA":r"[0-9a-f]{40}", "imageVersion":r"[0-9]{8}\.[0-9]{1,4}\.[0-9]{1,4}",
                "workflowRef":r"Kendot1/fatimania/\.github/workflows/[A-Za-z0-9._-]{1,150}\.ya?ml@refs/heads/[A-Za-z0-9._/-]{1,200}"}
    gate(set(runner) == set(patterns) and all(isinstance(runner[k], str) and re.fullmatch(v, runner[k])
                                             for k,v in patterns.items()))
    gate(all(isinstance(a[k], str) and re.fullmatch(HEX, a[k])
             for k in ("stageReceiptSHA256","controlToolSHA256","archiveSHA256")))
    gate(isinstance(a["imageID"], str) and re.fullmatch(DIGEST, a["imageID"]) and a["imageID"] not in {BASE,DONOR})
    return a


def lex_name(raw, directory=False, leading_dot=False):
    gate(isinstance(raw, str) and 0 < len(raw.encode("utf8")) <= 640)
    gate(not raw.startswith("/") and "\\" not in raw and not re.search(r"[\x00-\x1f\x7f]", raw))
    if leading_dot and raw.startswith("./"):
        raw = raw[2:]
    if directory and raw.endswith("/"):
        raw = raw[:-1]
    bits = raw.split("/")
    gate(parts_ok(bits))
    return raw


def parts_ok(parts):
    return all(part not in ("", ".", "..") and not part.startswith(".wh.") for part in parts)


def safe_target(member, target):
    gate(isinstance(target, str) and 0 < len(target.encode("utf8")) <= 640 and not target.startswith("/")
         and "\\" not in target and not re.search(r"[\x00-\x1f\x7f]", target))
    resolved = posixpath.normpath(posixpath.join(posixpath.dirname(member), target))
    return lex_name(resolved)


def stage_rows(data, a):
    gate(hash_bytes(data) == a["stageReceiptSHA256"])
    meta = strict_json(data)
    gate(type(meta) is dict and set(meta) == {"schema","head","lockBlob","helperSHA256","files"}
         and meta["schema"] == "fatimania-t004-stage-v2" and meta["head"] == HEAD and meta["lockBlob"] == LOCK
         and meta["helperSHA256"] == a["controlToolSHA256"] and type(meta["files"]) is list and 25 < len(meta["files"]) < 75000)
    entries = {}
    for row in meta["files"]:
        gate(type(row) is list and len(row) >= 3)
        name = lex_name(row[0])
        gate(name not in entries and name != "stage-receipt.json")
        if row[1] == "file":
            gate(len(row) == 5 and isinstance(row[2], str) and re.fullmatch(HEX,row[2])
                 and type(row[3]) is int and 0 <= row[3] <= FILE_MAX and row[4] in (0o644,0o755))
        elif row[1] == "dir":
            gate(tuple(row[1:]) == DIR)
        else:
            gate(row[1] == "link" and len(row) == 3)
            safe_target(name, row[2])
        entries[name] = tuple(row[1:])
    gate(entries.get("fixture-supervisor.mjs", (None,None))[:2] == ("file", RUN_SRC))
    def prove_link(name):
        resolved = name
        for _ in range(40):
            pieces = resolved.split("/")
            for i in range(1,len(pieces)+1):
                front = "/".join(pieces[:i])
                entry = entries.get(front)
                gate(entry is not None)
                if entry[0] == "link":
                    remainder = pieces[i:]
                    resolved = "/".join([safe_target(front,entry[1]), *remainder])
                    break
                gate(i == len(pieces) or entry == DIR)
            else:
                return
        raise BuildBlocked("symlink closure did not verify")

    for name,r in entries.items():
        if r[0] == "link":
            prove_link(name)
        for parent in PurePosixPath(name).parents:
            gate(str(parent) == "." or entries.get(str(parent)) == DIR)
    return {PAYLOAD + "/" + name: row for name,row in entries.items()}


def read_exact(source, count):
    data = source.read(count)
    gate(len(data) == count)
    return data


def consume(source, count, zero=False):
    h = hashlib.sha256()
    while count:
        data = read_exact(source,min(count,1024*1024))
        if zero:
            gate(not data.strip(b"\x00"))
        else:
            h.update(data)
        count -= len(data)
    return h.hexdigest()


def pax_data(data):
    fields = {}
    i = 0
    while i < len(data):
        stop = data.find(b" ", i, min(len(data),i+8))
        gate(stop > i and re.fullmatch(rb"[1-9][0-9]{0,4}",data[i:stop]))
        end = i + int(data[i:stop])
        gate(stop + 2 < end <= len(data) and data[end-1:end] == b"\n")
        key, delim, value = data[stop+1:end-1].partition(b"=")
        gate(delim == b"=" and key in (b"path",b"linkpath",b"mtime",b"atime",b"ctime") and key not in fields)
        text = value.decode("utf8")
        gate(0 < len(value) <= 640 and not re.search(r"[\x00-\x1f\x7f]",text))
        if key in (b"mtime",b"atime",b"ctime"):
            gate(re.fullmatch(r"-?[0-9]{1,12}(?:\.[0-9]{1,9})?",text))
        fields[key] = text
        i = end
    gate(len(fields) > 0)
    return fields


def suffix_layer(source, size, required, ancestors):
    gate(1024 <= size <= LAYER_MAX and size % 512 == 0)
    remaining = size
    seen = set()
    headers = 0
    pax = None
    while remaining >= 512:
        header = read_exact(source,512)
        remaining -= 512
        if header == b"\x00"*512:
            gate(pax is None and remaining >= 512 and required.keys() <= seen)
            consume(source,remaining,zero=True)
            return
        headers += 1
        gate(headers <= 150000 and header[257:265] in (b"ustar\x0000", b"ustar  \x00"))
        member = tarfile.TarInfo.frombuf(header, encoding="utf-8", errors="strict")
        gate(0 <= member.size <= FILE_MAX)
        padding = (-member.size) % 512
        gate(member.size + padding <= remaining)
        # Only local PAX path/link/time fields which Moby's standard tar reader understands.
        # No GNU long names, sparse, global PAX, xattrs, device, trigger or deletion records.
        if member.type == tarfile.XHDTYPE:
            gate(pax is None and 0 < member.size <= 8192)
            if member.name != '././@PaxHeader':
                lex_name(member.name, leading_dot=True)
            pax = pax_data(read_exact(source,member.size))
            consume(source,padding,zero=True)
            remaining -= member.size + padding
            continue
        gate(member.type in (tarfile.REGTYPE,tarfile.AREGTYPE,tarfile.DIRTYPE,tarfile.SYMTYPE)
             and member.uid == 0 and member.gid == 0 and member.uname in ("","root") and member.gname in ("","root")
             and member.devmajor == 0 and member.devminor == 0)
        ext = pax or {}
        pax = None
        directory = member.type == tarfile.DIRTYPE
        raw_name = lex_name(member.name, directory, leading_dot=True)
        name = lex_name(ext.get(b"path",raw_name), directory, leading_dot=True)
        # Physical fallback path must also stay in the reviewed namespace.
        gate(raw_name in ancestors or raw_name == ROOT or raw_name.startswith(ROOT+"/"))
        gate(name not in seen and (name in required or (name in ancestors and directory)))
        seen.add(name)
        expected = required.get(name,DIR)
        if directory:
            gate(expected == DIR and member.size == 0 and member.mode == 0o755 and not member.linkname
                 and b"linkpath" not in ext)
        elif member.type == tarfile.SYMTYPE:
            target = ext.get(b"linkpath",member.linkname)
            gate(expected == ("link",target) and member.mode == 0o777 and member.size == 0
                 and name.startswith(PAYLOAD+"/") and safe_target(name,target).startswith(PAYLOAD+"/"))
            if member.linkname:
                gate(safe_target(name,member.linkname).startswith(PAYLOAD+"/"))
        else:
            gate(expected[0] in ("file","helper") and member.mode == expected[-1] and not member.linkname
                 and b"linkpath" not in ext)
            if expected[0] == "file":
                gate(0 <= member.size == expected[2] <= max(FILE_MAX,RECEIPT_MAX))
            else:
                gate(0 < member.size <= 16*1024*1024)
            gate(consume(source,member.size) == expected[1])
        consume(source,padding,zero=True)
        remaining -= member.size + padding
    raise BuildBlocked("unterminated layer")


def layer_digest(tf, member):
    with tf.extractfile(member) as other:
        return "sha256:" + hashlib.file_digest(other,"sha256").hexdigest()


def base_path_proof(tf, members):
    # Digest-verified official Node base only: prove the /opt ancestor is a normal directory
    # and /opt/t004 was absent, so COPY cannot follow a pre-existing base path or replace it.
    found_opt = False
    for m in members:
        with tf.extractfile(m) as item, tarfile.open(fileobj=item, mode="r:") as layer:
            count = 0
            for row in layer:
                count += 1
                gate(count < 200000)
                name = posixpath.normpath("/" + row.name.strip("/")).lstrip("/")
                gate(name not in (".wh.opt",".wh..wh..opq","opt/.wh..wh..opq","opt/.wh.t004",ROOT)
                     and not name.startswith(ROOT+"/"))
                if name == "opt":
                    gate(row.isdir() and row.uid == 0 and row.gid == 0 and row.mode == 0o755
                         and not row.linkname and set(row.pax_headers) <= {"path","mtime","atime","ctime"})
                    found_opt = True
    gate(found_opt)


def real_config(raw):
    d = strict_json(raw)
    required = {"os","architecture","config","rootfs"}
    allowed = required | {"variant","os.version","os.features","history","created","author","comment","docker_version"}
    gate(type(d) is dict and required <= set(d) <= allowed
         and d["os"] == "linux" and d["architecture"] == "amd64"
         and d.get("variant") in (None,"") and d.get("os.version") in (None,"")
         and d.get("os.features") in (None,[]))
    for k in ("author","comment","docker_version","created"):
        text = d.get(k)
        gate(text is None or (type(text) is str and len(text) <= 1024 and not re.search(r"[\x00-\x1f\x7f]",text)))
    gate(d.get("history") is None or (type(d["history"]) is list and len(d["history"]) <= 128
         and all(type(row) is dict and set(row) <= {"created","created_by","comment","author","empty_layer"}
                 for row in d["history"])))
    diff = d["rootfs"]
    gate(type(diff) is dict and set(diff) == {"type","diff_ids"} and diff["type"] == "layers"
         and isinstance(diff["diff_ids"], list)
         and len(diff["diff_ids"]) <= 32 and len(set(diff["diff_ids"])) == len(diff["diff_ids"])
         and all(isinstance(x,str) and re.fullmatch(DIGEST,x) for x in diff["diff_ids"]))
    gate(isinstance(d["config"],dict))
    return d,diff["diff_ids"]


def compare_config(base, final, original, all_ids):
    gate(len(original) >= 2 and len(all_ids) == len(original)+2 and all_ids[:len(original)] == original)
    expected = dict(base["config"])
    gate(sorted(expected["Env"]) == sorted(BASE_ENV)
         and not any(expected.get(k) for k in ("Volumes","ExposedPorts","Healthcheck","OnBuild","WorkingDir")))
    # WORKDIR is fixed at docker create, not a third possible Dockerfile mkdir layer.
    expected.pop("WorkingDir",None)
    expected.update({"Env":sorted(BASE_ENV+ADDED_ENV), "Entrypoint":ARM, "User":"1000:1000"})
    expected.pop("Cmd",None)
    actual = dict(final["config"])
    gate(actual.get("Cmd") in (None,[]) and not actual.get("WorkingDir"))
    actual.pop("WorkingDir",None)
    actual.pop("Cmd",None)
    actual["Env"] = sorted(actual["Env"])
    gate(actual == expected)


def archive_members(tf):
    index = {}
    for row in tf:
        gate(len(index) < 160)
        name = lex_name(row.name,row.isdir(),leading_dot=True)
        gate(name not in index and row.sparse is None and set(row.pax_headers) <= {"path","mtime","atime","ctime"})
        if row.isdir():
            gate(name in ("blobs","blobs/sha256"))
        else:
            gate(row.type in (tarfile.REGTYPE,tarfile.AREGTYPE) and not row.linkname and 0 < row.size <= LAYER_MAX
                 and (name in ("manifest.json","index.json","oci-layout","repositories") or re.fullmatch(BLOB+HEX,name)))
        index[name] = row
    return index


def archive_item(tf, members, name, limit):
    m = members[name]
    gate(m.type in (tarfile.REGTYPE,tarfile.AREGTYPE) and 0 < m.size <= limit)
    with tf.extractfile(m) as fp:
        return read_exact(fp,m.size)


def verify_contents(source, base_raw, a):
    gate("sha256:" + hash_bytes(base_raw) == BASE)
    base, original = real_config(base_raw)
    with tarfile.open(fileobj=source, mode="r:") as tf:
        members = archive_members(tf)
        listing = strict_json(archive_item(tf,members,"manifest.json",262144))
        gate(type(listing) is list and len(listing)==1 and type(listing[0]) is dict)
        row = listing[0]
        config_name = BLOB + a["imageID"].split(":")[1]
        gate(row["Config"] == config_name)
        final_raw = archive_item(tf,members,config_name,262144)
        gate("sha256:" + hash_bytes(final_raw) == a["imageID"])
        final, diff_ids = real_config(final_raw)
        compare_config(base,final,original,diff_ids)
        # Moby 28.0.4 classic compatibility layout represents the DiffIDs, not compressed
        # descriptor digests in the optional OCI index (which is not used or loaded here).
        wanted = [BLOB + d.split(":")[1] for d in diff_ids]
        gate(row["Layers"] == wanted)
        actual = [members[n] for n in wanted]
        for x, wanted_diff in zip(actual,diff_ids):
            gate(x.type in (tarfile.REGTYPE,tarfile.AREGTYPE) and layer_digest(tf,x) == wanted_diff)
        base_path_proof(tf,actual[:-2])
        helper_layer,payload_layer = actual[-2:]
        with tf.extractfile(helper_layer) as fp:
            suffix_layer(fp,helper_layer.size,{HELPER:("helper",a["controlToolSHA256"],0o555)},
                         {"opt",ROOT,ROOT+"/bin"})
        # Read only the already-verified retained tar bytes to get its sealed entry vector.
        # The raw narrow pass below re-validates this metadata file's exact hash and all tar
        # semantics; this lookup is not used to extract or execute anything.
        with tf.extractfile(payload_layer) as fp, tarfile.open(fileobj=fp,mode="r:") as inside:
            seal = None
            count = 0
            for m in inside:
                count += 1
                gate(count <= 150000)
                if m.name.removeprefix("./") == SEAL_FILE:
                    gate(seal is None and m.type in (tarfile.REGTYPE,tarfile.AREGTYPE)
                         and 0 < m.size <= RECEIPT_MAX)
                    seal = m
            gate(seal is not None)
            with inside.extractfile(seal) as saved:
                data = read_exact(saved,seal.size)
        all_expected = stage_rows(data,a)
        all_expected[SEAL_FILE] = ("file",a["stageReceiptSHA256"],len(data),0o644)
        all_expected[PAYLOAD] = DIR
        with tf.extractfile(payload_layer) as fp:
            suffix_layer(fp,payload_layer.size,all_expected,{"opt",ROOT})
    return {"imageID":a["imageID"],"layers":diff_ids,"baseLayers":original,
            "stageReceiptSHA256":a["stageReceiptSHA256"],"controlToolSHA256":a["controlToolSHA256"]}


def verify_build(approval, wanted_sha, archive, base_config, runner):
    a = approved_inputs(approval,wanted_sha,runner)
    base_raw = read_pinned(base_config,BASE.split(":")[1],262144)
    with sealed_file(archive,ARCHIVE_MAX) as source:
        gate(hashlib.file_digest(source,"sha256").hexdigest() == a["archiveSHA256"])
        source.seek(0)
        return verify_contents(source,base_raw,a)
