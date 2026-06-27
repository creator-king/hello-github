import { desc } from "drizzle-orm";
import { accounts, accountBalances, netWorthSnapshots } from "@cfo/db";
import { getNetWorthHistory, getLatestNetWorth } from "@cfo/db/queries";
import { add, sum } from "@cfo/shared";
import { router, protectedProcedure, z } from "../init.js";

export const netWorthRouter = router({
  latest: protectedProcedure.query(async ({ ctx }) => {
    return getLatestNetWorth(ctx.db);
  }),

  history: protectedProcedure
    .input(z.object({ days: z.number().min(7).max(3650).default(365) }))
    .query(async ({ input, ctx }) => {
      return getNetWorthHistory(ctx.db, input.days);
    }),

  // Compute current net worth from live account balances and save snapshot
  snapshot: protectedProcedure.mutation(async ({ ctx }) => {
    const allAccounts = await ctx.db.query.accounts.findMany({
      where: (a, { eq }) => eq(a.isActive, true),
    });

    const breakdown: Record<string, string> = {};
    let totalAssets = "0.00";
    let totalLiabilities = "0.00";

    for (const account of allAccounts) {
      const [latest] = await ctx.db
        .select()
        .from(accountBalances)
        .where((b) => b.accountId === account.id)
        .orderBy(desc(accountBalances.asOfDate))
        .limit(1);

      if (!latest) continue;

      const balance = latest.balance;
      const type = account.accountType;

      breakdown[type] = add(breakdown[type] ?? "0.00", balance);

      if (["credit_card", "loan"].includes(type) && parseFloat(balance) < 0) {
        totalLiabilities = add(totalLiabilities, Math.abs(parseFloat(balance)).toFixed(2));
      } else {
        totalAssets = add(totalAssets, balance);
      }
    }

    const netWorth = (parseFloat(totalAssets) - parseFloat(totalLiabilities)).toFixed(2);

    const [snapshot] = await ctx.db
      .insert(netWorthSnapshots)
      .values({
        snapshotDate: new Date(),
        totalAssets,
        totalLiabilities,
        netWorth,
        breakdown: JSON.stringify(breakdown),
      })
      .returning();

    return snapshot;
  }),
});
