#!/usr/bin/env python3
"""Establish the pinned Linux host and inherited Unix-only socket restriction."""
import ctypes
import errno
import hashlib
import os
from pathlib import Path
import re
import socket
import stat
import subprocess
import sys

PG = Path("/usr/lib/postgresql/16/bin")
PG_VERSION = "16.16"
PG_PACKAGE = "16.16-1.pgdg24.04+1"
HOST_ENV = {"PATH": "/usr/bin:/bin", "LANG": "C", "LC_ALL": "C", "TZ": "UTC", "HOME": "/nonexistent"}
DPKG_QUERY = Path("/usr/bin/dpkg-query")
SYSTEM_SECCOMP = Path("/usr/lib/x86_64-linux-gnu/libseccomp.so.2")
BINARIES = {"postgresql-16": ("postgres", "initdb"), "postgresql-client-16": ("psql",)}


class Refuse(RuntimeError):
    pass


def require(test, label):
    if not test:
        raise Refuse(label)


def trusted_system_file(path, executable=False):
    require(path.is_absolute() and path.resolve(strict=True) == path, "untrusted native system path")
    for directory in path.parents:
        st = directory.stat()
        require(stat.S_ISDIR(st.st_mode) and st.st_uid == 0 and not (st.st_mode & 0o022),
                "native parent directory is not protected")
    st = path.stat()
    require(stat.S_ISREG(st.st_mode) and st.st_uid == 0 and not (st.st_mode & 0o6022),
            "native system file is writable, set-ID, or not owned by root")
    if executable:
        require(os.access(path, os.X_OK), "native system file is not executable")


def verify_amd64_noble():
    require(os.name == "posix" and sys.platform == "linux" and os.uname().machine == "x86_64",
            "requires native Linux amd64")
    require(os.geteuid() != 0, "refusing to execute the fixture as root")
    release = Path("/etc/os-release").resolve(strict=True)
    trusted_system_file(release)
    fields = dict(line.split("=", 1) for line in release.read_text(encoding="utf-8").splitlines()
                  if "=" in line and not line.startswith("#"))
    require((fields.get("ID", "").strip('"'), fields.get("VERSION_ID", "").strip('"')) == ("ubuntu", "24.04"),
            "only the reviewed Ubuntu 24.04 image family is supported")


def install_unix_only_filter():
    # Only allow normal AF_UNIX socket creation in this native test and its children.
    # The filter lives across the exec; failure to install it prevents any fixture launch.
    path = SYSTEM_SECCOMP.resolve(strict=True)
    require(path.parent == SYSTEM_SECCOMP.parent and path.name.startswith("libseccomp.so.2."),
            "untrusted libseccomp target")
    trusted_system_file(path)
    lib = ctypes.CDLL(str(path), use_errno=True)

    class ArgCompare(ctypes.Structure):
        _fields_ = [("arg", ctypes.c_uint), ("op", ctypes.c_int),
                    ("datum_a", ctypes.c_uint64), ("datum_b", ctypes.c_uint64)]

    lib.seccomp_init.argtypes = [ctypes.c_uint32]
    lib.seccomp_init.restype = ctypes.c_void_p
    lib.seccomp_syscall_resolve_name.argtypes = [ctypes.c_char_p]
    lib.seccomp_syscall_resolve_name.restype = ctypes.c_int
    lib.seccomp_rule_add_array.argtypes = [ctypes.c_void_p, ctypes.c_uint32, ctypes.c_int,
                                          ctypes.c_uint, ctypes.POINTER(ArgCompare)]
    lib.seccomp_rule_add_array.restype = ctypes.c_int
    lib.seccomp_load.argtypes = [ctypes.c_void_p]
    lib.seccomp_load.restype = ctypes.c_int
    lib.seccomp_release.argtypes = [ctypes.c_void_p]
    lib.seccomp_release.restype = None
    ctx = lib.seccomp_init(0x7FFF0000)  # SCMP_ACT_ALLOW: filter only the scoped setup and tests.
    require(bool(ctx), "could not initialize the socket restriction")
    try:
        # SCMP_CMP_NE (1); SCMP_ACT_ERRNO(EPERM).
        compare = ArgCompare(0, 1, socket.AF_UNIX, 0)
        deny = 0x00050000 | errno.EPERM
        for name in (b"socket", b"socketpair"):
            nr = lib.seccomp_syscall_resolve_name(name)
            require(nr >= 0 and lib.seccomp_rule_add_array(ctx, deny, nr, 1, ctypes.byref(compare)) == 0,
                    "could not install a required native socket guard rule")
        require(lib.seccomp_load(ctx) == 0, "could not load Unix-only native socket restriction")
    finally:
        lib.seccomp_release(ctx)


def package_query(*args):
    p = subprocess.run([str(DPKG_QUERY), *args], capture_output=True, text=True, check=False,
                       env=HOST_ENV, timeout=8)
    require(p.returncode == 0 and not p.stderr.strip(), "required package inventory unavailable")
    return p.stdout.rstrip("\n")


def verify_package_identity(output):
    require(output.split("\t") == ["install ok installed", PG_PACKAGE, "amd64"],
            "native PostgreSQL package or architecture is not the reviewed pin")


def inventory_for(package):
    possible = [Path(f"/var/lib/dpkg/info/{n}.md5sums")
                for n in (package, package + ":amd64")]
    present = [p for p in possible if p.is_file()]
    require(len(present) == 1, "expected a single installed package digest inventory")
    trusted_system_file(present[0])
    return present[0].read_text(encoding="utf-8").splitlines()


def verify_installed_binary(package, name, inventory):
    path = PG / name
    trusted_system_file(path, executable=True)
    reported = package_query("-S", str(path)).splitlines()
    require(reported in ([f"{package}: {path}"], [f"{package}:amd64: {path}"]),
            "native executable ownership did not match the reviewed package")
    rel = str(path).lstrip("/")
    pins = [m.group(1) for line in inventory if (m := re.fullmatch(r"([0-9a-f]{32})\s+(.+)", line))
            and m.group(2).removeprefix("./") == rel]
    require(len(pins) == 1, "native binary not present in the installed digest inventory")
    # Compare to Debian's package integrity metadata, not a signature or trust anchor.
    # Provenance is the trusted runner image, root-owned files and reviewed exact package pin.
    with path.open("rb") as fp:
        actual = hashlib.file_digest(fp, lambda: hashlib.md5(usedforsecurity=False)).hexdigest()
    require(actual == pins[0], "native binary did not match the package inventory")


def main():
    require(len(sys.argv) == 1, "no external path, database, or provider arguments accepted")
    os.umask(0o077)
    verify_amd64_noble()
    install_unix_only_filter()
    trusted_system_file(DPKG_QUERY, executable=True)
    for package, names in BINARIES.items():
        verify_package_identity(package_query("-W", "-f=${Status}\t${Version}\t${Architecture}\n", package))
        inventory = inventory_for(package)
        for name in names:
            verify_installed_binary(package, name, inventory)
    print(f"Verified preinstalled native PGDG {PG_PACKAGE} amd64 and loaded Unix-only socket guard.", flush=True)
    script = Path(__file__).resolve().with_name("run_fixture.py")
    py = str(Path("/usr/bin/python3").resolve(strict=True))
    os.execve(py, [py, "-I", "-B", str(script), "--pg-bin", str(PG), "--expected-version", PG_VERSION], HOST_ENV)


if __name__ == "__main__":
    try:
        main()
    except (Refuse, OSError, subprocess.SubprocessError) as exc:
        print(f"STOP (native fixture not run): {exc}", file=sys.stderr)
        raise SystemExit(2)
