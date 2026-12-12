
\getenv runtime_password POSTGRES_RUNTIME_PASSWORD
\getenv migration_password POSTGRES_MIGRATION_PASSWORD

BEGIN;

DO $$
BEGIN
    IF current_user IN ('supplyflow_runtime', 'supplyflow_migrator') THEN
        RAISE EXCEPTION 'Use a separate PostgreSQL bootstrap administrator';
    END IF;
END;
$$;

SELECT 'CREATE ROLE supplyflow_runtime'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'supplyflow_runtime')
\gexec
SELECT 'CREATE ROLE supplyflow_migrator'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'supplyflow_migrator')
\gexec

ALTER ROLE supplyflow_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS
    PASSWORD :'runtime_password';
ALTER ROLE supplyflow_migrator LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS
    PASSWORD :'migration_password';

REVOKE CREATE ON SCHEMA public FROM PUBLIC, supplyflow_runtime;
GRANT USAGE ON SCHEMA public TO supplyflow_runtime;
GRANT USAGE, CREATE ON SCHEMA public TO supplyflow_migrator;

-- Preserve the migration history on volumes initialized by the original scaffold.
ALTER TABLE IF EXISTS public.flyway_schema_history OWNER TO supplyflow_migrator;

COMMIT;
