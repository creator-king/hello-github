import { desc, gte, lte } from "drizzle-orm";
import type { Db } from "../client.js";
import { netWorthSnapshots } from "../schema/index.js";

export async function getNetWorthHistory(db: Db, days = 365) {
  const since = new Date();
  since.setDate(since.getDate() - days);

  return db
    .select()
    .from(netWorthSnapshots)
    .where(gte(netWorthSnapshots.snapshotDate, since))
    .orderBy(desc(netWorthSnapshots.snapshotDate));
}

export async function getLatestNetWorth(db: Db) {
  const rows = await db
    .select()
    .from(netWorthSnapshots)
    .orderBy(desc(netWorthSnapshots.snapshotDate))
    .limit(1);
  return rows[0] ?? null;
}

export async function getNetWorthRange(db: Db, from: Date, to: Date) {
  return db
    .select()
    .from(netWorthSnapshots)
    .where(
      gte(netWorthSnapshots.snapshotDate, from),
    )
    .where(lte(netWorthSnapshots.snapshotDate, to))
    .orderBy(desc(netWorthSnapshots.snapshotDate));
}
