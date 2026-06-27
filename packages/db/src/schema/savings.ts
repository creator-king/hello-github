import {
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { accounts } from "./accounts.js";
import { numeric } from "./shared.js";

export const savingsGoals = pgTable(
  "savings_goals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    targetAmount: numeric("target_amount").notNull(),
    currentAmount: numeric("current_amount").notNull().default("0"),
    targetDate: timestamp("target_date", { withTimezone: true }),
    // Link to a specific account (e.g., Marcus savings for emergency fund)
    linkedAccountId: uuid("linked_account_id").references(() => accounts.id, {
      onDelete: "set null",
    }),
    // emergency_fund | vacation | home_purchase | education | retirement | other
    category: text("category").notNull().default("other"),
    priority: text("priority").notNull().default("medium"), // low | medium | high
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("savings_goals_account_idx").on(t.linkedAccountId)],
);

export const netWorthSnapshots = pgTable(
  "net_worth_snapshots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    snapshotDate: timestamp("snapshot_date", { withTimezone: true }).notNull(),
    totalAssets: numeric("total_assets").notNull(),
    totalLiabilities: numeric("total_liabilities").notNull(),
    netWorth: numeric("net_worth").notNull(),
    // {checking, savings, brokerage, retirement, rsu, other}
    breakdown: text("breakdown").notNull().default("{}"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("net_worth_snapshots_date_idx").on(t.snapshotDate)],
);
