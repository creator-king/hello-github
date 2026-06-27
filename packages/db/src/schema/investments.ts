import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { accounts } from "./accounts.js";
import { numeric, numericPrice, numericQuantity } from "./shared.js";

export const holdings = pgTable(
  "holdings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    symbol: text("symbol").notNull(),
    name: text("name").notNull(),
    holdingType: text("holding_type").notNull(), // stock | etf | mutual_fund | bond | cash | rsu | rsa
    quantity: numericQuantity("quantity").notNull(),
    costBasis: numeric("cost_basis").notNull(),
    currentPrice: numericPrice("current_price"),
    priceAsOf: timestamp("price_as_of", { withTimezone: true }),
    // RSU/RSA vesting: [{grantDate, vestDate, quantity, vestedQuantity}]
    vestingSchedule: jsonb("vesting_schedule").$type<VestEvent[]>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("holdings_account_idx").on(t.accountId),
    index("holdings_symbol_idx").on(t.symbol),
  ],
);

export type VestEvent = {
  grantDate: string;
  vestDate: string;
  quantity: string;
  vestedQuantity: string;
  grantPrice?: string;
};

export const taxLots = pgTable(
  "tax_lots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    holdingId: uuid("holding_id")
      .notNull()
      .references(() => holdings.id, { onDelete: "cascade" }),
    acquiredDate: timestamp("acquired_date", { withTimezone: true }).notNull(),
    quantity: numericQuantity("quantity").notNull(),
    costBasisPerShare: numericPrice("cost_basis_per_share").notNull(),
    // short_term (<1yr) | long_term (>=1yr)
    lotType: text("lot_type").notNull(),
    soldDate: timestamp("sold_date", { withTimezone: true }),
    proceeds: numeric("proceeds"),
    gainLoss: numeric("gain_loss"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("tax_lots_holding_idx").on(t.holdingId),
    index("tax_lots_acquired_idx").on(t.acquiredDate),
  ],
);

export const priceHistory = pgTable(
  "price_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    symbol: text("symbol").notNull(),
    date: timestamp("date", { withTimezone: true }).notNull(),
    open: numericPrice("open"),
    high: numericPrice("high"),
    low: numericPrice("low"),
    close: numericPrice("close").notNull(),
    volume: text("volume"),
  },
  (t) => [
    index("price_history_symbol_date_idx").on(t.symbol, t.date),
  ],
);
