import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { accounts } from "./accounts.js";
import { categories } from "./budgets.js";
import { numeric } from "./shared.js";

export const uploadBatches = pgTable("upload_batches", {
  id: uuid("id").primaryKey().defaultRandom(),
  filename: text("filename").notNull(),
  fileType: text("file_type").notNull(), // csv | pdf
  sourceType: text("source_type").notNull(), // amazon | chase | schwab | vanguard | manual
  status: text("status").notNull().default("pending"), // pending | processing | completed | failed
  rowCount: text("row_count"),
  matchedCount: text("matched_count"),
  errorDetails: jsonb("error_details").$type<Record<string, unknown>>(),
  uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
});

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    uploadBatchId: uuid("upload_batch_id").references(() => uploadBatches.id, {
      onDelete: "set null",
    }),
    date: timestamp("date", { withTimezone: true }).notNull(),
    // Positive = credit (money in), Negative = debit (money out)
    amount: numeric("amount").notNull(),
    description: text("description").notNull(),
    merchantName: text("merchant_name"),
    isPending: boolean("is_pending").notNull().default(false),
    isReconciled: boolean("is_reconciled").notNull().default(false),
    source: text("source").notNull().default("manual"), // plaid | csv_upload | manual
    plaidTransactionId: text("plaid_transaction_id"),
    // Preserve original data from Plaid or CSV — never mutate
    rawData: jsonb("raw_data").$type<Record<string, unknown>>(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("transactions_account_date_idx").on(t.accountId, t.date),
    index("transactions_category_idx").on(t.categoryId),
    index("transactions_plaid_id_idx").on(t.plaidTransactionId),
    index("transactions_date_idx").on(t.date),
    index("transactions_merchant_idx").on(t.merchantName),
  ],
);
