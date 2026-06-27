import {
  boolean,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { numeric } from "./shared.js";

export const institutionEnum = pgEnum("institution", [
  "chase",
  "schwab",
  "vanguard",
  "marcus",
  "fidelity",
  "other",
]);

export const accountTypeEnum = pgEnum("account_type", [
  "checking",
  "savings",
  "brokerage",
  "retirement_401k",
  "ira",
  "roth_ira",
  "rsu",
  "rsa",
  "credit_card",
  "loan",
  "other",
]);

export const accounts = pgTable(
  "accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    institution: institutionEnum("institution").notNull(),
    accountType: accountTypeEnum("account_type").notNull(),
    currency: text("currency").notNull().default("USD"),
    isManual: boolean("is_manual").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
    // Plaid fields — stored encrypted via TOKEN_ENCRYPTION_KEY
    plaidAccountId: text("plaid_account_id"),
    plaidAccessTokenEncrypted: text("plaid_access_token_encrypted"),
    plaidItemId: text("plaid_item_id"),
    // Schwab fields
    schwabAccountId: text("schwab_account_id"),
    schwabAccessTokenEncrypted: text("schwab_access_token_encrypted"),
    schwabRefreshTokenEncrypted: text("schwab_refresh_token_encrypted"),
    schwabTokenExpiresAt: timestamp("schwab_token_expires_at", { withTimezone: true }),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    // Flexible metadata: RSU grant details, account numbers (last 4), etc.
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("accounts_institution_idx").on(t.institution),
    index("accounts_plaid_item_idx").on(t.plaidItemId),
  ],
);

export const accountBalances = pgTable(
  "account_balances",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    balance: numeric("balance").notNull(),
    asOfDate: timestamp("as_of_date", { withTimezone: true }).notNull(),
    source: text("source").notNull().default("manual"), // plaid | manual | api
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("account_balances_account_date_idx").on(t.accountId, t.asOfDate),
  ],
);

export const debtAccounts = pgTable("debt_accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  accountId: uuid("account_id")
    .notNull()
    .references(() => accounts.id, { onDelete: "cascade" }),
  creditLimit: numeric("credit_limit"),
  interestRate: numeric("interest_rate"), // APR as decimal e.g. 0.2199
  minimumPayment: numeric("minimum_payment"),
  statementCloseDate: text("statement_close_date"), // day of month "28"
  paymentDueDate: text("payment_due_date"),         // day of month "25"
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
