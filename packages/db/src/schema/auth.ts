import {
  boolean,
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  // Argon2id hash — never plaintext
  passwordHash: text("password_hash").notNull(),
  // TOTP secret — encrypted with TOKEN_ENCRYPTION_KEY at rest
  totpSecretEncrypted: text("totp_secret_encrypted"),
  totpEnrolledAt: timestamp("totp_enrolled_at", { withTimezone: true }),
  // Argon2id-hashed backup codes (comma-separated hashes)
  backupCodesHash: text("backup_codes_hash"),
  isLocked: boolean("is_locked").notNull().default(false),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  failedLoginCount: text("failed_login_count").notNull().default("0"),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  lastLoginIp: text("last_login_ip"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // Session token stored in httpOnly cookie; hashed value in DB
    tokenHash: text("token_hash").notNull().unique(),
    deviceInfo: text("device_info"),
    ipAddress: text("ip_address"),
    lastActiveAt: timestamp("last_active_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("sessions_user_idx").on(t.userId),
    index("sessions_token_idx").on(t.tokenHash),
    index("sessions_expires_idx").on(t.expiresAt),
  ],
);
