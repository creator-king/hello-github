-- Run this AFTER migrations with cfo_migrate user.
-- Grants DML-only access to cfo_app on all tables.
-- Re-run whenever new tables are added.

GRANT USAGE ON SCHEMA public TO cfo_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO cfo_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO cfo_app;

-- audit_logs: INSERT only — no UPDATE or DELETE ever
REVOKE UPDATE, DELETE ON audit_logs FROM cfo_app;
