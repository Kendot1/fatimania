#!/usr/bin/env python3
"""Native PostgreSQL-only probe; run via the isolated QA bootstrap, not a project database."""
import argparse
import errno
import hashlib
import json
import os
from pathlib import Path
from queue import Empty, Queue
import re
import shutil
import signal
import socket
import stat
import subprocess
import sys
import tempfile
from threading import Thread
import time
import uuid

PIN = "b81a25cd97fab39ecbf4e0c0aeec0410f73fffc24972309120af65a5d9252faf"
TOOLS = ("postgres", "initdb", "psql")
BOOT = "f003_bootstrap"
A = "f003_amber_a"
B = "f003_amber_b"
VIEWER = "f003_birch"
REVOKED_PROBE = "f003_revoked_probe"
SUBJECT = "'00000000-0000-4000-8000-000000000101'::uuid"
P = "f003_fixture."
CARD = [{"alias": "AmberCard", "campusCode": "amber", "skills": ["Maps"]}]
TAG_DONE = "F003_DONE"


class Fail(RuntimeError):
    pass


def require(value, message):
    if not value:
        raise Fail(message)


def verify_socket_boundary():
    # Test socket creation only; do not connect to an endpoint.
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM):
        pass
    for family in (socket.AF_INET, socket.AF_INET6):
        try:
            with socket.socket(family, socket.SOCK_STREAM):
                pass
        except OSError as exc:
            require(exc.errno == errno.EPERM, "non-Unix socket restriction was not proven")
        else:
            raise Fail("refusing native test without the inherited non-Unix socket restriction")


def safe_env(bin_dir, home):
    return {
        "HOME": str(home),
        "PATH": str(bin_dir) + os.pathsep + os.defpath,
        "LANG": "C",
        "LC_ALL": "C",
        "TZ": "UTC",
    }


def find_tools(bin_dir, version):
    require(os.name == "posix", "Unix sockets are required; use a separately approved Unix runner")
    require(os.geteuid() != 0, "do not run the fixture as root")
    require(re.fullmatch(r"(15|16|17|18)\.\d+", version), "pin an exact PostgreSQL 15-18 version")
    require(bin_dir.is_absolute() and bin_dir.is_dir(), "approved PostgreSQL bin directory is absent")
    bin_dir = bin_dir.resolve()
    result = {}
    for name in TOOLS:
        path = bin_dir / name
        require(path.is_file() and os.access(path, os.X_OK), f"missing approved binary: {name}")
        proc = subprocess.run([str(path), "--version"], text=True, capture_output=True,
                              env=safe_env(bin_dir, "/nonexistent"), timeout=5)
        found = re.search(r"\(PostgreSQL\)\s+(\d+\.\d+)(?:\s|$)", proc.stdout)
        require(proc.returncode == 0 and found and found.group(1) == version, f"version mismatch: {name}")
        result[name] = path
    return result


class Channel:
    """One normal PostgreSQL client process, independently authenticated as a fixture role."""
    def __init__(self, arguments, env, cwd):
        self.process = subprocess.Popen(arguments, text=True, bufsize=1, env=env, cwd=cwd,
                                        stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                        stderr=subprocess.STDOUT)
        self.queue = Queue()

        def read():
            for line in self.process.stdout:
                self.queue.put(line.rstrip("\r\n"))
            self.queue.put(None)
        self.thread = Thread(target=read, daemon=True)
        self.thread.start()

    def send(self, script):
        self.process.stdin.write(script)
        self.process.stdin.flush()

    def until(self, marker, seconds):
        deadline = time.monotonic() + seconds
        result = []
        while time.monotonic() < deadline:
            try:
                line = self.queue.get(timeout=max(0, deadline - time.monotonic()))
            except Empty:
                break
            if line is None:
                break
            if line == marker:
                return result
            result.append(line)
        raise Fail("independent database client stopped before its expected synchronization marker"
                   + msg_tail(result))

    def finish(self):
        require(self.process.wait(timeout=10) == 0, "independent client failed")
        self.thread.join(timeout=2)

    def close(self):
        if self.process.poll() is None:
            self.process.terminate()
            try:
                self.process.wait(timeout=4)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait(timeout=3)
        self.thread.join(timeout=2)
        for pipe in (self.process.stdin, self.process.stdout):
            try:
                pipe.close()
            except BrokenPipeError:
                pass


def msg_tail(lines):
    return ": " + " / ".join(lines[-3:])[:500] if lines else ""


class Cluster:
    def __init__(self, tools, folder, version):
        self.tools, self.root, self.version = tools, folder, version
        self.data, self.sock, self.home = (folder / n for n in ("data", "sock", "home"))
        self.marker = str(uuid.uuid4())
        self.socket_number = "55473"  # Unix-socket suffix only; there is no TCP listener.
        self.lock_reached = 0
        self.server = None

    def run(self, tool, arguments, *, script=None, app=None, timeout=30):
        env = safe_env(self.tools[tool].parent, self.home)
        if tool == "psql":
            env["PGCONNECT_TIMEOUT"] = "2"
        if app is not None:
            env["PGAPPNAME"] = app
        return subprocess.run([str(self.tools[tool]), *map(str, arguments)], text=True, input=script,
                              cwd=self.root, env=env, timeout=timeout, capture_output=True)

    def verified(self, tool, arguments, *, label, **kwargs):
        p = self.run(tool, arguments, **kwargs)
        require(p.returncode == 0, label + msg_tail(p.stderr.splitlines()))
        return p.stdout.strip()

    def start(self):
        require(re.fullmatch(r"/tmp/f003pg-[A-Za-z0-9_-]+", str(self.root)), "unexpected private folder path")
        require(self.root.stat().st_uid == os.geteuid() and stat.S_IMODE(self.root.stat().st_mode) == 0o700,
                "fixture folder must be private and owned by this process user")
        self.sock.mkdir(mode=0o700)
        self.home.mkdir(mode=0o700)
        self.verified("initdb", ["-D", self.data, "-U", BOOT, "--auth=trust", "--locale=C", "--encoding=UTF8"],
                      label="fresh initdb failed", timeout=40)
        hba = self.data / "pg_hba.conf"
        config = self.data / "postgresql.conf"
        for file in (hba, config):
            require(file.is_file() and not file.is_symlink() and file.stat().st_uid == os.geteuid(),
                    "unexpected path for freshly initialized cluster configuration")
        # This fresh cluster intentionally grants nothing on host connections.
        hba.write_text("local all all trust\n", encoding="ascii")
        with config.open("a", encoding="utf-8") as fp:
            fp.write(f"\nlisten_addresses = ''\nunix_socket_directories = '{self.sock}'\n"
                     f"unix_socket_permissions = 0700\nport = {self.socket_number}\n"
                     "ssl = off\nshared_preload_libraries = ''\n"
                     "statement_timeout = '15s'\nlock_timeout = '10s'\n"
                     "idle_in_transaction_session_timeout = '18s'\n"
                     f"f003_fixture.instance_marker = '{self.marker}'\n")
        with (self.root / "postgres.log").open("xb") as log:
            self.server = subprocess.Popen([str(self.tools["postgres"]), "-D", str(self.data)], cwd=self.root,
                                           env=safe_env(self.tools["postgres"].parent, self.home),
                                           stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT,
                                           start_new_session=True, close_fds=True)
        self.wait_for_own_server(hba)

    def wait_for_own_server(self, hba):
        statement = """SELECT (inet_server_addr() IS NULL)::int, current_setting('listen_addresses'),
          current_setting('unix_socket_directories'), current_setting('data_directory'),
          current_setting('f003_fixture.instance_marker'), current_setting('server_version'),
          current_setting('hba_file');"""
        socket_path = self.sock / f".s.PGSQL.{self.socket_number}"
        deadline = time.monotonic() + 22
        while time.monotonic() < deadline and self.server.poll() is None:
            if socket_path.exists():
                st = socket_path.lstat()
                require(stat.S_ISSOCK(st.st_mode) and st.st_uid == os.geteuid()
                        and stat.S_IMODE(st.st_mode) == 0o700, "fixture socket is not private")
                result = self.run("psql", self.psql_args(BOOT), script=statement + "\n", timeout=4)
                if result.returncode == 0:
                    fields = result.stdout.strip().split("|")
                    require(len(fields) == 7 and fields[:5] == ["1", "", str(self.sock), str(self.data), self.marker]
                            and fields[5].split()[0] == self.version and fields[6] == str(hba),
                            "refusing schema: fresh server identity did not match")
                    return
            time.sleep(0.08)
        raise Fail("fresh PostgreSQL child did not become ready on its verified Unix socket")

    def psql_args(self, role):
        require(role in (BOOT, A, B, VIEWER, REVOKED_PROBE, "f003_no_binding", "f003_guest"), "unknown fixture database role")
        return ["-X", "-q", "-A", "-t", "-w", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose",
                "-h", str(self.sock), "-p", self.socket_number, "-U", role, "-d", "postgres", "-f", "-"]

    def value(self, role, statement, label="fixture query failed"):
        return self.verified("psql", self.psql_args(role), label=label, script=statement + "\n", timeout=23)

    def expect(self, role, statement, wanted, label):
        actual = self.value(role, statement, label=label)
        require(actual == wanted, f"{label}: expected {wanted!r}, got {actual!r}")

    def permission_denied(self, role, statement, label):
        r = self.run("psql", self.psql_args(role), script=statement + "\n", timeout=12)
        require(r.returncode == 3 and re.search(r"\b42501\b", r.stderr) is not None,
                "expected PostgreSQL insufficient_privilege, not a setup error: " + label
                + msg_tail(r.stderr.splitlines()))

    def projected(self):
        raw = self.value(VIEWER, f"SELECT coalesce(jsonb_agg(to_jsonb(c)), '[]'::jsonb) FROM {P}directory() c;")
        return json.loads(raw)

    def projection(self, wanted, label):
        got = self.projected()
        require(got == wanted, f"{label}: expected {wanted!r}, got {got!r}")

    def ticket(self):
        raw = self.value(A, f"SELECT {P}capture_preview();")
        require(raw.isascii() and raw.isdecimal() and int(raw) > 0, "fixture did not produce a preview")
        return int(raw)

    def enable(self, ticket, expected="enabled"):
        self.expect(A, f"SELECT {P}enable_from_preview({ticket});", expected, "enable result")

    def explicit_off(self):
        self.expect(A, f"SELECT {P}opt_out();", "off", "own explicit opt-out")

    def gen(self):
        return int(self.value(BOOT, f"SELECT c.generation FROM {P}consent c "
                             f"JOIN {P}draft d USING (instance) WHERE d.owner_id = {SUBJECT};"))

    def turn_on_fictional_policy(self):
        self.value(BOOT, f"UPDATE {P}policy_witness SET fixture_on=true, continuity_available=true;")

    def channel(self, role, app_name):
        env = safe_env(self.tools["psql"].parent, self.home)
        env["PGAPPNAME"] = app_name
        return Channel([str(self.tools["psql"]), *self.psql_args(role)], env, self.root)

    def race(self, first, first_value, second, second_value, *, abort_first=False):
        # Prove real blocking by backend PID, not by sleep or a sequential duplicate retry.
        holder_ready = """SELECT count(*) FROM pg_stat_activity
                         WHERE application_name='f003-race-first' AND state='idle in transaction'
                           AND starts_with(query, 'SELECT f003_fixture.');"""
        admin_wait = """SELECT count(*) FROM pg_stat_activity waiting
                      JOIN pg_stat_activity holding ON holding.pid=ANY(pg_blocking_pids(waiting.pid))
                      WHERE waiting.application_name='f003-race-second'
                        AND holding.application_name='f003-race-first';"""
        first_conn = self.channel(A, "f003-race-first")
        second_conn = None
        try:
            first_conn.send(f"BEGIN ISOLATION LEVEL READ COMMITTED;\n{first}\n")
            deadline = time.monotonic() + 6
            ready = False
            while time.monotonic() < deadline and first_conn.process.poll() is None:
                if self.value(BOOT, holder_ready) == "1":
                    ready = True
                    break
                time.sleep(0.04)
            require(ready, "first database writer did not reach an open transaction")
            second_conn = self.channel(B, "f003-race-second")
            second_conn.send(f"BEGIN ISOLATION LEVEL READ COMMITTED;\n{second}\nCOMMIT;\n\\echo {TAG_DONE}\n\\q\n")
            deadline = time.monotonic() + 6
            blocked = False
            while time.monotonic() < deadline and second_conn.process.poll() is None:
                if self.value(BOOT, admin_wait) == "1":
                    blocked = True
                    break
                time.sleep(0.04)
            require(blocked, "no actual second-backend lock wait was witnessed")
            self.lock_reached += 1
            first_conn.send(("ROLLBACK;" if abort_first else "COMMIT;") + f"\n\\echo {TAG_DONE}\n\\q\n")
            first_conn.finish()
            require(first_conn.until(TAG_DONE, 4) == [first_value], "unexpected first client result")
            require(second_conn.until(TAG_DONE, 7) == [second_value], "unexpected second client result")
            second_conn.finish()
        finally:
            first_conn.close()
            if second_conn is not None:
                second_conn.close()

    def stop(self):
        # Only signal the exact direct child we started; never signal a PID read from disk.
        if self.server is not None and self.server.poll() is None:
            self.server.send_signal(signal.SIGINT)  # PostgreSQL fast shutdown.
            try:
                self.server.wait(timeout=12)
            except subprocess.TimeoutExpired:
                self.server.send_signal(signal.SIGQUIT)  # Immediate shutdown of our child only.
                self.server.wait(timeout=8)
        markers = [self.data / "postmaster.pid", self.sock / f".s.PGSQL.{self.socket_number}",
                   self.sock / f".s.PGSQL.{self.socket_number}.lock"]
        require(self.server is None or self.server.poll() is not None, "our fixture process still exists")
        require(not any(os.path.lexists(i) for i in markers),
                "fixture PID or Unix socket marker remains; preserve its directory")
        shutil.rmtree(self.root)
        require(not os.path.lexists(self.root), "fixture directory still exists")


def verify(c):
    cases = []

    def passed(case):
        cases.append(case)
        print(f"PASS {case}", flush=True)

    c.projection([], "default-off gate")
    c.expect(A, f"SELECT alias || '|' || bio FROM {P}draft;",
             "AmberCard|owner-only amber note", "owner-only columns under RLS")
    c.expect(VIEWER, f"SELECT alias FROM {P}draft;", "BirchCard", "independent role sees only its own draft")
    c.expect("f003_no_binding", f"SELECT count(alias) FROM {P}draft;", "0", "unbound role receives no rows")
    c.permission_denied("f003_guest", f"SELECT alias FROM {P}draft;", "anonymous role has no grant")
    c.permission_denied(A, f"SELECT instance FROM {P}draft;", "internal draft revision or ID not granted")
    c.permission_denied(A, f"SELECT count(*) FROM {P}invite_witness;", "invite rows are restricted")
    c.permission_denied(A, f"SELECT count(*) FROM {P}adult_witness;", "attestation rows are restricted")
    c.permission_denied(A, f"SELECT count(*) FROM {P}consent;", "consent rows are restricted")
    passed("DB01 default-off/private projection, independent owner RLS and table/column grants")

    c.turn_on_fictional_policy()
    c.enable(c.ticket())
    c.projection(CARD, "fresh opt-in visible from a different role on a new connection")
    c.value(BOOT, f"UPDATE {P}mailbox_witness SET pending_marker=2 WHERE owner_id={SUBJECT};")
    c.projection(CARD, "pending-only change does not change effective mailbox proof")
    passed("DB02 exact projection persisted to another connection; pending-only marker not authoritative")

    stale_candidate = c.ticket()
    # Distinct commits; no owner/API/directory read between the two effective updates.
    c.value(BOOT, f"UPDATE {P}mailbox_witness SET effective_marker=2 WHERE owner_id={SUBJECT};")
    c.value(BOOT, f"UPDATE {P}mailbox_witness SET effective_marker=1 WHERE owner_id={SUBJECT};")
    c.projection([], "independent reader first after effective proof changes and returns to initial value")
    c.enable(stale_candidate, "stale")
    c.enable(c.ticket())
    c.projection(CARD, "fresh consent after effective revision changes")
    passed("DB03 persisted effective-mailbox witness survives an away/back transition with no intervening app read")

    c.value(BOOT, f"UPDATE {P}adult_witness SET affirmed=false WHERE owner_id={SUBJECT};")
    c.value(BOOT, f"UPDATE {P}adult_witness SET affirmed=true WHERE owner_id={SUBJECT};")
    c.projection([], "independent read first after lapse and regain")
    c.enable(c.ticket())
    c.value(BOOT, f"UPDATE {P}policy_witness SET continuity_available=false;")
    c.projection([], "unavailable continuity returns no projection")
    c.expect(A, f"SELECT alias FROM {P}draft;", "AmberCard", "live own read is independent of eligibility")
    c.expect(A, f"SELECT {P}capture_preview();", "", "no approval preview with unavailable authority")
    c.value(BOOT, f"UPDATE {P}policy_witness SET continuity_available=true;")
    c.projection([], "availability returning does not reauthorize old consent")
    passed("DB04 attestation lapse/regain and authority outage never revive stored consent; own access retained")

    c.value(BOOT, f"UPDATE {P}invite_witness SET expires_at=clock_timestamp()+interval '5 seconds', "
                 f"issuance_marker=issuance_marker+1 WHERE owner_id={SUBJECT};")
    c.enable(c.ticket())
    c.projection(CARD, "finite grant valid before natural expiry")
    # Authority timing witness only; this is not an owner, API, or directory read.
    c.value(BOOT, f"SELECT pg_sleep(greatest(0::double precision,"
                 f" extract(epoch FROM (expires_at-clock_timestamp()))::double precision+0.08))"
                 f" FROM {P}invite_witness WHERE owner_id={SUBJECT};")
    c.expect(BOOT, f"SELECT (clock_timestamp()>expires_at)::int FROM {P}invite_witness WHERE owner_id={SUBJECT};",
             "1", "test control witnessed actual clock expiry")
    c.value(BOOT, f"UPDATE {P}invite_witness SET expires_at=clock_timestamp()+interval '1 hour', "
                 f"issuance_marker=issuance_marker+1 WHERE owner_id={SUBJECT};")
    c.projection([], "first independent view after clock expiry and renewal")
    passed("DB05 actual database-clock invite expiry then renewal between application reads requires re-consent")

    c.enable(c.ticket())
    c.expect(REVOKED_PROBE, f"SELECT alias FROM {P}draft;", "AmberCard", "pre-revocation owner is live")
    c.value(BOOT, f"UPDATE {P}session_bind SET live=false WHERE login='{REVOKED_PROBE}';")
    c.expect(BOOT, f"SELECT (expires_at>clock_timestamp())::int FROM {P}session_bind "
                  f"WHERE login='{REVOKED_PROBE}';", "1", "fixture session has remaining lifetime")
    c.expect(REVOKED_PROBE, f"SELECT count(alias) FROM {P}draft;", "0", "revoked fixture binding may not read its own rows")
    c.expect(REVOKED_PROBE, f"SELECT count(*) FROM {P}directory();", "0", "revoked fixture binding receives no directory rows")
    c.expect(REVOKED_PROBE, f"SELECT {P}opt_out();", "denied", "revoked fixture binding has no owner action")
    c.expect(A, f"SELECT alias FROM {P}draft;", "AmberCard", "independent live binding unchanged")
    passed("DB06 actual policy read under revoked fixture binding with future expiry; independent live binding intact")

    c.explicit_off()
    contender = c.ticket()
    before = c.gen()
    c.race(f"SELECT {P}enable_from_preview({contender});", "enabled",
           f"SELECT {P}enable_from_preview({contender});", "stale")
    require(c.gen() == before + 1, "two writers must commit only one generation")
    c.projection(CARD, "one accepted publication after two competing writes")
    passed("DB07 two independent application-role connections contended on one consent generation")

    c.explicit_off()
    contender = c.ticket()
    before = c.gen()
    c.race(f"SELECT {P}opt_out();", "off", f"SELECT {P}enable_from_preview({contender});", "stale")
    require(c.gen() == before + 1, "already-off write must fence the delayed enable")
    c.projection([], "independent post-race read confirms off persisted")
    passed("DB08 already-off opt-out that commits before delayed enable fences the stale writer")

    contender = c.ticket()
    before = c.gen()
    c.race(f"SELECT {P}enable_from_preview({contender});", "enabled",
           f"SELECT {P}enable_from_preview({contender});", "enabled", abort_first=True)
    require(c.gen() == before + 1, "rolled-back writer must not persist a generation")
    c.projection(CARD, "waiting legitimate writer committed after rollback")
    passed("DB09 rollback leaves no partial approval; a waiting writer can use the unspent generation")

    c.value(BOOT, f"UPDATE {P}policy_witness SET fixture_on=false;")
    c.projection([], "fixture-only directory disabled")
    c.expect(A, f"SELECT alias FROM {P}draft;", "AmberCard", "private draft remains readable during disablement")
    passed("DB10 disablement closed the projection without discarding owner data")
    return cases


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--pg-bin", type=Path, required=True, help="approved absolute PostgreSQL binary directory")
    ap.add_argument("--expected-version", required=True, help="exact approved PostgreSQL version, e.g. 16.11")
    ap.add_argument("--preflight", action="store_true", help="version checks only; do not create files or connect")
    options = ap.parse_args()
    verify_socket_boundary()
    tools = find_tools(options.pg_bin, options.expected_version)
    if options.preflight:
        print("PASS native prerequisite versions (no database accessed)")
        return

    schema = Path(__file__).resolve().with_name("schema.sql").read_bytes()
    require(hashlib.sha256(schema).hexdigest() == PIN, "schema bytes failed the fixture pin")
    cluster = Cluster(tools, Path(tempfile.mkdtemp(prefix="f003pg-", dir="/tmp")), options.expected_version)
    cases = []
    try:
        cluster.start()
        cluster.value(BOOT, schema.decode("utf-8"), "disposable fixture schema rejected")
        cases = verify(cluster)
    finally:
        # Give the exclusively owned child a bounded teardown on normal cancellation.
        saved = {sig: signal.signal(sig, signal.SIG_IGN) for sig in (signal.SIGINT, signal.SIGTERM)}
        try:
            cluster.stop()
        except (Fail, OSError, subprocess.SubprocessError):
            print("WARNING: disposable local fixture teardown was not verified; no PASS", file=sys.stderr)
            raise
        finally:
            for sig, handler in saved.items():
                signal.signal(sig, handler)
    require(len(cases) == 10 and cluster.lock_reached == 3, "incomplete fixture evidence")
    print(json.dumps({"scope": "PostgreSQL-only synthetic fixture", "version": cluster.version,
                      "cases_passed": len(cases), "independent_lock_waits": cluster.lock_reached,
                      "unix_socket_only": True, "fixture_cleanup": True, "real_auth_or_t003": False}), flush=True)


def interrupted(signum, frame):
    raise Fail("fixture interrupted; no acceptance receipt")


if __name__ == "__main__":
    signal.signal(signal.SIGINT, interrupted)
    signal.signal(signal.SIGTERM, interrupted)
    try:
        main()
    except (Fail, OSError, subprocess.SubprocessError) as exc:
        print(f"STOP: {exc}", file=sys.stderr)
        raise SystemExit(2)
