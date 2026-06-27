import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

// Append-only audit log. The cfo_app DB user has INSERT only — no UPDATE or DELETE.
// Every security-sensitive action must be recorded here.
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // login | logout | login_failed | 2fa_enrolled | 2fa_failed | password_changed
    // account_linked | account_unlinked | plaid_token_accessed | file_uploaded
    // balance_edited | recommendation_generated | session_revoked | key_rotated
    action: text("action").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    // Non-sensitive context: account_id (not account number), file_type, etc.
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_logs_action_idx").on(t.action),
    index("audit_logs_created_at_idx").on(t.createdAt),
  ],
);
