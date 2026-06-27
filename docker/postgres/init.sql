-- Create least-privilege application user (no DDL, no superuser)
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'cfo_app') THEN
    CREATE ROLE cfo_app WITH LOGIN PASSWORD 'changeme_app';
  END IF;
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'cfo_migrate') THEN
    CREATE ROLE cfo_migrate WITH LOGIN PASSWORD 'changeme_migrate';
  END IF;
END
$$;

-- cfo_migrate can create/alter tables (used only during migrations)
GRANT ALL PRIVILEGES ON DATABASE personal_cfo TO cfo_migrate;

-- cfo_app gets DML only on the public schema after tables exist
-- Granted again post-migration via scripts/grant-app-permissions.sql
GRANT CONNECT ON DATABASE personal_cfo TO cfo_app;
GRANT USAGE ON SCHEMA public TO cfo_app;

-- Enable SSL enforcement
ALTER SYSTEM SET ssl = on;
