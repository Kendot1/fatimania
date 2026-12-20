-- Review-only T004 bootstrap for a separately proved, freshly owned Unix-only cluster.
-- Caller must supply the independently verified system ID and exactly two generated passwords
-- via the private psql input channel, never persisted logs or process arguments.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL search_path = pg_catalog, pg_temp;
SELECT pg_catalog.set_config('fatimania_qa.expected_cluster', :'qa_cluster_system_id', true)
          AS cluster_guard
\gset
DO $preflight$
DECLARE
  expected text := pg_catalog.current_setting('fatimania_qa.expected_cluster', true);
BEGIN
  IF SESSION_USER <> 'postgres' OR CURRENT_USER <> 'postgres'
    OR pg_catalog.current_database() <> 'postgres'
    OR pg_catalog.inet_server_addr() IS NOT NULL
    OR pg_catalog.current_setting('listen_addresses') <> ''
    OR pg_catalog.current_setting('server_version_num') <> '170012'
    OR expected IS NULL OR expected !~ '^[1-9][0-9]{0,19}$'
    OR (SELECT system_identifier::text FROM pg_catalog.pg_control_system()) IS DISTINCT FROM expected
    OR pg_catalog.to_regnamespace('auth') IS NOT NULL
    OR pg_catalog.to_regnamespace('fatimania_qa_data') IS NOT NULL
    OR pg_catalog.to_regnamespace('fatimania_qa_guard') IS NOT NULL
    OR EXISTS (
      SELECT FROM pg_catalog.pg_roles
      WHERE rolname IN ('supabase_auth_admin', 'fatimania_qa_authenticator',
                       'anon', 'authenticated', 'authenticator', 'service_role')
    )
  THEN
    RAISE EXCEPTION 'Not the approved empty local provider test cluster';
  END IF;
END;
$preflight$;
CREATE ROLE supabase_auth_admin LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE
  NOREPLICATION NOBYPASSRLS PASSWORD :'qa_auth_db_password';
CREATE ROLE fatimania_qa_authenticator LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE
  NOREPLICATION NOBYPASSRLS PASSWORD :'qa_rest_db_password';
CREATE ROLE anon NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE authenticated NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT anon, authenticated TO fatimania_qa_authenticator WITH ADMIN FALSE, INHERIT FALSE, SET TRUE;
REVOKE ALL ON DATABASE postgres FROM PUBLIC;
GRANT CONNECT ON DATABASE postgres TO supabase_auth_admin, fatimania_qa_authenticator;
CREATE SCHEMA auth AUTHORIZATION supabase_auth_admin;
COMMIT;
-- The real GoTrue embedded migrations come after this. Do not modify provider Auth RLS or create
-- users directly. Use the separately pinned companion policy installer after actual migrations.
