import { and, desc, eq, gte, ilike, lte, sql } from "drizzle-orm";
import type { Db } from "../client.js";
import { transactions } from "../schema/index.js";

export type TransactionFilters = {
  accountId?: string;
  categoryId?: string;
  from?: Date;
  to?: Date;
  search?: string;
  limit?: number;
  offset?: number;
};

export async function getTransactions(db: Db, filters: TransactionFilters = {}) {
  const conditions = [];

  if (filters.accountId) {
    conditions.push(eq(transactions.accountId, filters.accountId));
  }
  if (filters.categoryId) {
    conditions.push(eq(transactions.categoryId, filters.categoryId));
  }
  if (filters.from) {
    conditions.push(gte(transactions.date, filters.from));
  }
  if (filters.to) {
    conditions.push(lte(transactions.date, filters.to));
  }
  if (filters.search) {
    conditions.push(ilike(transactions.description, `%${filters.search}%`));
  }

  return db
    .select()
    .from(transactions)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(transactions.date))
    .limit(filters.limit ?? 100)
    .offset(filters.offset ?? 0);
}

export async function getSpendingByCategory(db: Db, from: Date, to: Date) {
  return db
    .select({
      categoryId: transactions.categoryId,
      total: sql<string>`SUM(${transactions.amount})`,
      count: sql<string>`COUNT(*)`,
    })
    .from(transactions)
    .where(
      and(
        gte(transactions.date, from),
        lte(transactions.date, to),
        sql`${transactions.amount} < 0`,
      ),
    )
    .groupBy(transactions.categoryId);
}
