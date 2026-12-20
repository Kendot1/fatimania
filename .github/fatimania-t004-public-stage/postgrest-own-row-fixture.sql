-- Fatimania 003 T004 candidate. Review-only; not a migration or authority to run.
-- Exact isolated baseline: PostgreSQL 17.12, GoTrue 2.199.0, PostgREST 16.7.
-- Trusted bootstrap supplies two nonsecret psql variables from its owned cluster:
-- qa_cluster_system_id (fresh pg_controldata ID), qa_rest_login (reviewed restricted login).
-- Use the fresh cluster's private Unix socket only, after provider migrations, before users.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL search_path = pg_catalog, pg_temp;

SELECT pg_catalog.set_config('fatimania_qa.expected_cluster', :'qa_cluster_system_id', true)
           AS fixture_cluster,
       pg_catalog.set_config('fatimania_qa.expected_rest_login', :'qa_rest_login', true)
           AS fixture_login
\gset

DO $install_guard$
DECLARE
  expected_cluster text := pg_catalog.current_setting('fatimania_qa.expected_cluster', true);
  rest_login text := pg_catalog.current_setting('fatimania_qa.expected_rest_login', true);
  principal text;
BEGIN
  IF pg_catalog.current_database() <> 'postgres'
     OR pg_catalog.inet_server_addr() IS NOT NULL
     OR pg_catalog.current_setting('server_version_num') <> '170012'
     OR expected_cluster IS NULL
     OR expected_cluster !~ '^[0-9]{1,20}$'
     OR NOT EXISTS (
       SELECT FROM pg_catalog.pg_roles WHERE rolname = SESSION_USER AND rolsuper
     )
  THEN
    RAISE EXCEPTION 'Fatimania isolated fixture database preflight failed';
  END IF;

  IF (SELECT system_identifier::text FROM pg_catalog.pg_control_system())
       IS DISTINCT FROM expected_cluster
     OR pg_catalog.to_regnamespace('fatimania_qa_guard') IS NOT NULL
     OR pg_catalog.to_regnamespace('fatimania_qa_data') IS NOT NULL
  THEN
    RAISE EXCEPTION 'Fatimania fresh fixture identity preflight failed';
  END IF;

  IF rest_login IS NULL OR rest_login !~ '^[a-z][a-z0-9_]{0,62}$'
     OR NOT EXISTS (
       SELECT FROM pg_catalog.pg_roles WHERE rolname::text = rest_login
         AND rolcanlogin AND NOT rolinherit AND NOT rolsuper
         AND NOT rolcreaterole AND NOT rolcreatedb AND NOT rolreplication
         AND NOT rolbypassrls
     )
     OR (SELECT count(*) FROM pg_catalog.pg_roles
           WHERE rolname IN ('anon', 'authenticated')
             AND NOT rolcanlogin AND NOT rolsuper AND NOT rolcreaterole
             AND NOT rolcreatedb AND NOT rolreplication AND NOT rolbypassrls) <> 2
  THEN
    RAISE EXCEPTION 'Fatimania fixture roles are not least privilege';
  END IF;

  IF NOT pg_catalog.pg_has_role(rest_login, 'anon', 'SET')
     OR NOT pg_catalog.pg_has_role(rest_login, 'authenticated', 'SET')
     OR EXISTS (
       SELECT FROM pg_catalog.pg_auth_members AS m
       JOIN pg_catalog.pg_roles AS member ON member.oid = m.member
       JOIN pg_catalog.pg_roles AS granted ON granted.oid = m.roleid
       WHERE member.rolname IN ('anon', 'authenticated')
          OR (member.rolname::text = rest_login AND
              (granted.rolname NOT IN ('anon', 'authenticated')
               OR m.admin_option OR m.inherit_option OR NOT m.set_option))
     )
  THEN
    RAISE EXCEPTION 'Fatimania fixture roles have unexpected membership';
  END IF;

  IF (SELECT count(*) FROM pg_catalog.pg_class AS t
      JOIN pg_catalog.pg_namespace AS n ON n.oid = t.relnamespace
      JOIN pg_catalog.pg_roles AS owner ON owner.oid = t.relowner
      WHERE n.nspname = 'auth' AND t.relname IN ('users', 'sessions')
        AND t.relkind = 'r' AND t.relrowsecurity AND NOT t.relforcerowsecurity
        AND owner.rolname = 'supabase_auth_admin'
        AND NOT owner.rolsuper AND NOT owner.rolbypassrls AND NOT owner.rolreplication) <> 2
  THEN
    RAISE EXCEPTION 'Fatimania supported provider ownership/RLS not established';
  END IF;

  IF EXISTS (
    SELECT
    FROM (VALUES
      ('auth.users'::regclass, 'id', ARRAY['uuid'::regtype::oid]),
      ('auth.users'::regclass, 'email', ARRAY['text'::regtype::oid, 'varchar'::regtype::oid]),
      ('auth.users'::regclass, 'email_confirmed_at', ARRAY['timestamptz'::regtype::oid]),
      ('auth.users'::regclass, 'banned_until', ARRAY['timestamptz'::regtype::oid]),
      ('auth.users'::regclass, 'deleted_at', ARRAY['timestamptz'::regtype::oid]),
      ('auth.users'::regclass, 'is_anonymous', ARRAY['bool'::regtype::oid]),
      ('auth.sessions'::regclass, 'id', ARRAY['uuid'::regtype::oid]),
      ('auth.sessions'::regclass, 'user_id', ARRAY['uuid'::regtype::oid]),
      ('auth.sessions'::regclass, 'not_after', ARRAY['timestamptz'::regtype::oid]),
      ('auth.sessions'::regclass, 'oauth_client_id', ARRAY['uuid'::regtype::oid])
    ) AS required(relation_oid, column_name, type_oids)
    WHERE NOT EXISTS (
      SELECT FROM pg_catalog.pg_attribute AS a
      WHERE a.attrelid = required.relation_oid
        AND a.attname::text = required.column_name AND NOT a.attisdropped
        AND a.atttypid = ANY(required.type_oids)
    )
  ) OR NOT EXISTS (
    SELECT FROM pg_catalog.pg_constraint AS f
    WHERE f.conname = 'sessions_user_id_fkey' AND f.contype = 'f'
      AND f.conrelid = 'auth.sessions'::regclass AND f.confrelid = 'auth.users'::regclass
      AND f.convalidated AND f.confdeltype = 'c'
      AND f.conkey = ARRAY[
        (SELECT attnum FROM pg_catalog.pg_attribute
         WHERE attrelid = 'auth.sessions'::regclass AND attname = 'user_id' AND NOT attisdropped)
      ]
      AND f.confkey = ARRAY[
        (SELECT attnum FROM pg_catalog.pg_attribute
         WHERE attrelid = 'auth.users'::regclass AND attname = 'id' AND NOT attisdropped)
      ]
  )
  THEN
    RAISE EXCEPTION 'Fatimania pinned provider schema not established';
  END IF;

  FOREACH principal IN ARRAY ARRAY[rest_login, 'anon', 'authenticated'] LOOP
    IF pg_catalog.has_any_column_privilege(principal, 'auth.users', 'SELECT, INSERT, UPDATE, REFERENCES')
       OR pg_catalog.has_any_column_privilege(principal, 'auth.sessions', 'SELECT, INSERT, UPDATE, REFERENCES')
       OR pg_catalog.has_table_privilege(principal, 'auth.users', 'DELETE, TRUNCATE, TRIGGER')
       OR pg_catalog.has_table_privilege(principal, 'auth.sessions', 'DELETE, TRUNCATE, TRIGGER')
    THEN
      RAISE EXCEPTION 'Fatimania fixture role already has raw provider table privileges';
    END IF;
  END LOOP;

  IF EXISTS (SELECT FROM auth.users) OR EXISTS (SELECT FROM auth.sessions) THEN
    RAISE EXCEPTION 'Fatimania fixture requires zero pre-existing users and sessions';
  END IF;
END;
$install_guard$;

-- No DDL/ACL/RLS changes to auth.*, no role creation, no BYPASSRLS.
CREATE SCHEMA fatimania_qa_guard AUTHORIZATION supabase_auth_admin;
CREATE SCHEMA fatimania_qa_data;
REVOKE ALL ON SCHEMA fatimania_qa_guard, fatimania_qa_data FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA fatimania_qa_guard, fatimania_qa_data TO authenticated;

CREATE FUNCTION fatimania_qa_guard.current_session_is_live()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $guard$
DECLARE
  claims jsonb;
  caller_id uuid;
  session_id uuid;
  at_start timestamptz := pg_catalog.statement_timestamp();
  uuid_pattern CONSTANT text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
BEGIN
  IF SESSION_USER::text IS DISTINCT FROM
       pg_catalog.current_setting('fatimania_qa.bound_rest_login', true)
  THEN
    RETURN false;
  END IF;

  claims := NULLIF(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb;
  IF pg_catalog.jsonb_typeof(claims) IS DISTINCT FROM 'object'
     OR (claims ->> 'iss') IS DISTINCT FROM 'http://127.0.0.1:49160/auth/v1'
     OR ((claims -> 'aud') IS DISTINCT FROM '"authenticated"'::jsonb
         AND (claims -> 'aud') IS DISTINCT FROM '["authenticated"]'::jsonb)
     OR (claims ->> 'role') IS DISTINCT FROM 'authenticated'
     OR (claims -> 'is_anonymous') IS DISTINCT FROM 'false'::jsonb
     OR pg_catalog.jsonb_typeof(claims -> 'sub') IS DISTINCT FROM 'string'
     OR pg_catalog.jsonb_typeof(claims -> 'session_id') IS DISTINCT FROM 'string'
     OR pg_catalog.jsonb_typeof(claims -> 'exp') IS DISTINCT FROM 'number'
     OR (claims ->> 'sub') !~ uuid_pattern
     OR (claims ->> 'session_id') !~ uuid_pattern
  THEN
    RETURN false;
  END IF;

  IF (claims ->> 'exp')::numeric <= EXTRACT(EPOCH FROM at_start) THEN
    RETURN false;
  END IF;

  caller_id := (claims ->> 'sub')::uuid;
  session_id := (claims ->> 'session_id')::uuid;
  IF caller_id = '00000000-0000-0000-0000-000000000000'::uuid
     OR session_id = '00000000-0000-0000-0000-000000000000'::uuid
  THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT FROM auth.sessions AS s
    JOIN auth.users AS u ON u.id = s.user_id
    WHERE s.id = session_id AND s.user_id = caller_id
      AND s.oauth_client_id IS NULL
      AND (s.not_after IS NULL OR s.not_after > at_start)
      AND u.is_anonymous IS FALSE AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until <= at_start)
      AND u.email_confirmed_at IS NOT NULL AND u.email <> ''
  );
EXCEPTION WHEN data_exception THEN
  RETURN false;
END;
$guard$;
-- The function installs its own bound setting on entry and restores it on exit.
ALTER FUNCTION fatimania_qa_guard.current_session_is_live()
  SET fatimania_qa.bound_rest_login TO :'qa_rest_login';
ALTER FUNCTION fatimania_qa_guard.current_session_is_live() OWNER TO supabase_auth_admin;
REVOKE ALL ON FUNCTION fatimania_qa_guard.current_session_is_live() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION fatimania_qa_guard.current_session_is_live() TO authenticated;

CREATE TABLE fatimania_qa_data.owned_marker (
  owner_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  marker text UNIQUE NOT NULL CHECK (marker IN ('fixture-owner', 'fixture-control'))
);
REVOKE ALL ON TABLE fatimania_qa_data.owned_marker FROM PUBLIC, anon, authenticated;
GRANT SELECT (marker) ON TABLE fatimania_qa_data.owned_marker TO authenticated;
ALTER TABLE fatimania_qa_data.owned_marker ENABLE ROW LEVEL SECURITY;
ALTER TABLE fatimania_qa_data.owned_marker FORCE ROW LEVEL SECURITY;

CREATE POLICY qa_own_live_marker ON fatimania_qa_data.owned_marker
FOR SELECT TO authenticated
USING (
  CASE WHEN (SELECT fatimania_qa_guard.current_session_is_live())
    THEN owner_id::text = (
      SELECT NULLIF(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
    )
    ELSE false
  END
);

COMMIT;
