-- Private Feature 003 PostgreSQL-only acceptance candidate; not a product migration.
-- Apply only through run_fixture.py to the fresh Unix-socket-only fixture cluster.
\set ON_ERROR_STOP on
BEGIN;
DO $guard$
BEGIN
  IF current_user <> 'f003_bootstrap' OR current_database() <> 'postgres'
     OR inet_server_addr() IS NOT NULL OR current_setting('listen_addresses') <> ''
     OR nullif(current_setting('f003_fixture.instance_marker', true), '') IS NULL
     OR EXISTS (SELECT FROM pg_roles WHERE left(rolname, 3) <> 'pg_' AND rolname <> 'f003_bootstrap')
     OR EXISTS (SELECT FROM pg_namespace WHERE nspname NOT IN ('pg_catalog','pg_toast','information_schema','public'))
  THEN
    RAISE EXCEPTION 'Refusing DDL outside the freshly initialized Feature 003 fixture';
  END IF;
END;
$guard$;

CREATE ROLE f003_kernel NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE f003_request NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE f003_amber_a LOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE f003_amber_b LOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE f003_birch LOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE f003_no_binding LOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE f003_revoked_probe LOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE f003_guest LOGIN NOSUPERUSER NOBYPASSRLS;
GRANT f003_request TO f003_amber_a, f003_amber_b, f003_birch, f003_no_binding, f003_revoked_probe;
CREATE SCHEMA f003_fixture AUTHORIZATION f003_kernel;
REVOKE ALL ON SCHEMA f003_fixture FROM PUBLIC;
GRANT USAGE ON SCHEMA f003_fixture TO f003_request;
SET LOCAL ROLE f003_kernel;
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
CREATE SEQUENCE f003_fixture.revision AS bigint;
CREATE TABLE f003_fixture.subject (id uuid PRIMARY KEY);
-- Test adapter only. In production a PostgreSQL login name is not a Supabase session.
CREATE TABLE f003_fixture.session_bind (
  login name PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES f003_fixture.subject ON DELETE CASCADE,
  live boolean NOT NULL, confirmed boolean NOT NULL, expires_at timestamptz NOT NULL
);
CREATE TABLE f003_fixture.mailbox_witness (
  owner_id uuid PRIMARY KEY REFERENCES f003_fixture.subject ON DELETE CASCADE,
  effective_marker bigint NOT NULL, pending_marker bigint,
  confirmed_and_allowed boolean NOT NULL, source_available boolean NOT NULL,
  revision bigint NOT NULL DEFAULT nextval('f003_fixture.revision')
);
CREATE TABLE f003_fixture.invite_witness (
  owner_id uuid PRIMARY KEY REFERENCES f003_fixture.subject ON DELETE CASCADE,
  revoked boolean NOT NULL, expires_at timestamptz NOT NULL,
  issuance_marker bigint NOT NULL,
  revision bigint NOT NULL DEFAULT nextval('f003_fixture.revision')
);
CREATE TABLE f003_fixture.adult_witness (
  owner_id uuid PRIMARY KEY REFERENCES f003_fixture.subject ON DELETE CASCADE,
  affirmed boolean NOT NULL,
  revision bigint NOT NULL DEFAULT nextval('f003_fixture.revision')
);
CREATE TABLE f003_fixture.policy_witness (
  singleton boolean PRIMARY KEY CHECK (singleton),
  fixture_on boolean NOT NULL DEFAULT false, continuity_available boolean NOT NULL DEFAULT false,
  policy_marker bigint NOT NULL,
  revision bigint NOT NULL DEFAULT nextval('f003_fixture.revision')
);
CREATE TABLE f003_fixture.draft (
  owner_id uuid PRIMARY KEY REFERENCES f003_fixture.subject ON DELETE CASCADE,
  instance bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  draft_revision bigint NOT NULL CHECK (draft_revision > 0),
  shared_revision bigint NOT NULL CHECK (shared_revision > 0),
  alias text NOT NULL CHECK (char_length(alias) BETWEEN 1 AND 50),
  campus_code text NOT NULL CHECK (campus_code IN ('amber','birch')),
  skills text[] NOT NULL CHECK (cardinality(skills) BETWEEN 0 AND 10),
  bio text CHECK (char_length(bio) <= 280)
);
-- Private consent state cannot be modified directly by a request role.
CREATE TABLE f003_fixture.consent (
  instance bigint PRIMARY KEY REFERENCES f003_fixture.draft(instance) ON DELETE CASCADE,
  generation bigint NOT NULL DEFAULT 0 CHECK (generation >= 0),
  approved_share bigint, approved_gate bigint[],
  CHECK ((approved_share IS NULL) = (approved_gate IS NULL))
);
-- Internal fixture handles, NOT production opaque preview values or a retention design.
CREATE TABLE f003_fixture.preview (
  ticket bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  instance bigint NOT NULL REFERENCES f003_fixture.draft(instance) ON DELETE CASCADE,
  shared_revision bigint NOT NULL, generation bigint NOT NULL, gate bigint[] NOT NULL
);

DO $policies$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'subject','session_bind','mailbox_witness','invite_witness','adult_witness',
    'policy_witness','draft','consent','preview'
  ] LOOP
    EXECUTE format('ALTER TABLE f003_fixture.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE f003_fixture.%I FORCE ROW LEVEL SECURITY', table_name);
    EXECUTE format(
      'CREATE POLICY fixture_kernel ON f003_fixture.%I TO f003_kernel USING (true) WITH CHECK (true)', table_name);
  END LOOP;
END;
$policies$;

CREATE FUNCTION f003_fixture.advance_witness() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $fn$
BEGIN
  NEW.revision := nextval('f003_fixture.revision'::regclass);
  RETURN NEW;
END;
$fn$;
CREATE TRIGGER effective_mailbox_revision
BEFORE UPDATE ON f003_fixture.mailbox_witness FOR EACH ROW
WHEN (ROW(OLD.effective_marker, OLD.confirmed_and_allowed, OLD.source_available)
      IS DISTINCT FROM ROW(NEW.effective_marker, NEW.confirmed_and_allowed, NEW.source_available))
EXECUTE FUNCTION f003_fixture.advance_witness();
CREATE TRIGGER invite_revision
BEFORE UPDATE ON f003_fixture.invite_witness FOR EACH ROW
WHEN (ROW(OLD.revoked, OLD.expires_at, OLD.issuance_marker)
      IS DISTINCT FROM ROW(NEW.revoked, NEW.expires_at, NEW.issuance_marker))
EXECUTE FUNCTION f003_fixture.advance_witness();
CREATE TRIGGER adult_revision
BEFORE UPDATE ON f003_fixture.adult_witness FOR EACH ROW
WHEN (OLD.affirmed IS DISTINCT FROM NEW.affirmed)
EXECUTE FUNCTION f003_fixture.advance_witness();
CREATE TRIGGER policy_revision
BEFORE UPDATE ON f003_fixture.policy_witness FOR EACH ROW
WHEN (ROW(OLD.fixture_on, OLD.continuity_available, OLD.policy_marker)
      IS DISTINCT FROM ROW(NEW.fixture_on, NEW.continuity_available, NEW.policy_marker))
EXECUTE FUNCTION f003_fixture.advance_witness();

CREATE FUNCTION f003_fixture.live_subject(at_time timestamptz) RETURNS uuid
LANGUAGE sql STABLE SET search_path = pg_catalog AS $fn$
  SELECT b.owner_id FROM f003_fixture.session_bind AS b
  WHERE b.login = session_user AND b.live AND b.confirmed AND b.expires_at > at_time
$fn$;
CREATE FUNCTION f003_fixture.owns(candidate uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $fn$
  SELECT coalesce(candidate = f003_fixture.live_subject(statement_timestamp()), false)
$fn$;
CREATE POLICY live_owner_draft ON f003_fixture.draft FOR SELECT TO f003_request
  USING (f003_fixture.owns(owner_id));
GRANT SELECT (alias, campus_code, skills, bio) ON f003_fixture.draft TO f003_request;

CREATE FUNCTION f003_fixture.current_gate(subject_id uuid, at_time timestamptz) RETURNS bigint[]
LANGUAGE sql STABLE SET search_path = pg_catalog AS $fn$
  SELECT ARRAY[m.revision, i.revision, a.revision, p.revision]
  FROM f003_fixture.mailbox_witness AS m
  JOIN f003_fixture.invite_witness AS i USING (owner_id)
  JOIN f003_fixture.adult_witness AS a USING (owner_id)
  CROSS JOIN f003_fixture.policy_witness AS p
  WHERE m.owner_id = subject_id
    AND m.confirmed_and_allowed AND m.source_available
    AND NOT i.revoked AND i.expires_at > at_time AND a.affirmed
    AND p.singleton AND p.fixture_on AND p.continuity_available
$fn$;
CREATE FUNCTION f003_fixture.lock_live_subject() RETURNS uuid
LANGUAGE sql VOLATILE SET search_path = pg_catalog AS $fn$
  SELECT b.owner_id FROM f003_fixture.session_bind AS b
  WHERE b.login = session_user AND b.live AND b.confirmed AND b.expires_at > clock_timestamp()
  FOR SHARE
$fn$;
CREATE FUNCTION f003_fixture.lock_gate(subject_id uuid) RETURNS void
LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog AS $fn$
BEGIN
  PERFORM p.singleton FROM f003_fixture.policy_witness p WHERE p.singleton FOR SHARE;
  PERFORM m.owner_id FROM f003_fixture.mailbox_witness m WHERE m.owner_id = subject_id FOR SHARE;
  PERFORM i.owner_id FROM f003_fixture.invite_witness i WHERE i.owner_id = subject_id FOR SHARE;
  PERFORM a.owner_id FROM f003_fixture.adult_witness a WHERE a.owner_id = subject_id FOR SHARE;
END;
$fn$;

CREATE FUNCTION f003_fixture.capture_preview() RETURNS bigint
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $fn$
  INSERT INTO f003_fixture.preview (instance, shared_revision, generation, gate)
  SELECT d.instance, d.shared_revision, c.generation, g.value
  FROM f003_fixture.draft d JOIN f003_fixture.consent c USING (instance)
  CROSS JOIN LATERAL (SELECT f003_fixture.current_gate(d.owner_id, statement_timestamp()) AS value) g
  WHERE d.owner_id = f003_fixture.live_subject(statement_timestamp()) AND g.value IS NOT NULL
  RETURNING ticket
$fn$;
CREATE FUNCTION f003_fixture.enable_from_preview(preview_ticket bigint) RETURNS text
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $fn$
DECLARE
  live_owner uuid;
  draft_instance bigint;
  draft_share bigint;
  current_generation bigint;
  now_gate bigint[];
  saved_preview f003_fixture.preview%ROWTYPE;
BEGIN
  live_owner := f003_fixture.lock_live_subject();
  IF live_owner IS NULL THEN RETURN 'denied'; END IF;
  PERFORM f003_fixture.lock_gate(live_owner);
  SELECT d.instance, d.shared_revision INTO draft_instance, draft_share
    FROM f003_fixture.draft d WHERE d.owner_id = live_owner FOR SHARE;
  IF NOT FOUND THEN RETURN 'stale'; END IF;
  SELECT c.generation INTO current_generation
    FROM f003_fixture.consent c WHERE c.instance = draft_instance FOR UPDATE;
  IF NOT FOUND THEN RETURN 'denied'; END IF;

  -- The consent row is locked before checking its generation. Under READ COMMITTED
  -- the waiting transaction reads the committed row version, not its old generation.
  now_gate := f003_fixture.current_gate(live_owner, clock_timestamp());
  IF now_gate IS NULL OR f003_fixture.live_subject(clock_timestamp()) IS DISTINCT FROM live_owner
  THEN RETURN 'denied'; END IF;
  SELECT p.* INTO saved_preview FROM f003_fixture.preview p
    WHERE p.ticket = preview_ticket AND p.instance = draft_instance;
  IF NOT FOUND OR saved_preview.shared_revision <> draft_share
     OR saved_preview.generation <> current_generation OR saved_preview.gate IS DISTINCT FROM now_gate
  THEN RETURN 'stale'; END IF;

  UPDATE f003_fixture.consent c
  SET generation = c.generation + 1, approved_share = draft_share, approved_gate = now_gate
  WHERE c.instance = draft_instance AND c.generation = saved_preview.generation;
  IF NOT FOUND THEN RETURN 'stale'; END IF;
  RETURN 'enabled';
END;
$fn$;
CREATE FUNCTION f003_fixture.opt_out() RETURNS text
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $fn$
DECLARE
  live_owner uuid;
  draft_instance bigint;
BEGIN
  live_owner := f003_fixture.lock_live_subject();
  IF live_owner IS NULL THEN RETURN 'denied'; END IF;
  SELECT d.instance INTO draft_instance FROM f003_fixture.draft d
    WHERE d.owner_id = live_owner FOR SHARE;
  IF NOT FOUND THEN RETURN 'off'; END IF;
  PERFORM c.generation FROM f003_fixture.consent c WHERE c.instance = draft_instance FOR UPDATE;
  IF NOT FOUND OR f003_fixture.live_subject(clock_timestamp()) IS DISTINCT FROM live_owner
  THEN RETURN 'denied'; END IF;
  UPDATE f003_fixture.consent c
  SET generation = c.generation + 1, approved_share = NULL, approved_gate = NULL
  WHERE c.instance = draft_instance;
  RETURN 'off';
END;
$fn$;
CREATE FUNCTION f003_fixture.directory(only_campus text DEFAULT NULL)
RETURNS TABLE (alias text, "campusCode" text, skills text[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $fn$
  SELECT d.alias, d.campus_code, d.skills
  FROM f003_fixture.draft d JOIN f003_fixture.consent c USING (instance)
  WHERE f003_fixture.current_gate(f003_fixture.live_subject(statement_timestamp()), statement_timestamp()) IS NOT NULL
    AND c.approved_share = d.shared_revision
    AND c.approved_gate = f003_fixture.current_gate(d.owner_id, statement_timestamp())
    AND (only_campus IS NULL OR only_campus = d.campus_code)
  ORDER BY d.alias COLLATE "C", d.instance
  LIMIT 20
$fn$;
REVOKE ALL ON ALL TABLES IN SCHEMA f003_fixture FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA f003_fixture FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA f003_fixture FROM PUBLIC;
GRANT EXECUTE ON FUNCTION f003_fixture.owns(uuid), f003_fixture.capture_preview(),
  f003_fixture.enable_from_preview(bigint), f003_fixture.opt_out(), f003_fixture.directory(text) TO f003_request;

INSERT INTO f003_fixture.subject (id) VALUES
  ('00000000-0000-4000-8000-000000000101'), ('00000000-0000-4000-8000-000000000102');
INSERT INTO f003_fixture.session_bind (login, owner_id, live, confirmed, expires_at) VALUES
  ('f003_amber_a','00000000-0000-4000-8000-000000000101',true,true,clock_timestamp()+interval '1 hour'),
  ('f003_amber_b','00000000-0000-4000-8000-000000000101',true,true,clock_timestamp()+interval '1 hour'),
  ('f003_birch','00000000-0000-4000-8000-000000000102',true,true,clock_timestamp()+interval '1 hour'),
  ('f003_revoked_probe','00000000-0000-4000-8000-000000000101',true,true,clock_timestamp()+interval '1 hour');
INSERT INTO f003_fixture.mailbox_witness (owner_id, effective_marker, confirmed_and_allowed, source_available)
  SELECT id, 1, true, true FROM f003_fixture.subject;
INSERT INTO f003_fixture.invite_witness (owner_id, revoked, expires_at, issuance_marker)
  SELECT id, false, clock_timestamp()+interval '1 hour', 1 FROM f003_fixture.subject;
INSERT INTO f003_fixture.adult_witness (owner_id, affirmed)
  SELECT id, true FROM f003_fixture.subject;
INSERT INTO f003_fixture.policy_witness (singleton, policy_marker) VALUES (true, 1);
INSERT INTO f003_fixture.draft (owner_id, draft_revision, shared_revision, alias, campus_code, skills, bio) VALUES
  ('00000000-0000-4000-8000-000000000101',1,1,'AmberCard','amber',ARRAY['Maps'],'owner-only amber note'),
  ('00000000-0000-4000-8000-000000000102',1,1,'BirchCard','birch',ARRAY['Layout'],'owner-only birch note');
INSERT INTO f003_fixture.consent (instance) SELECT instance FROM f003_fixture.draft;
COMMIT;
