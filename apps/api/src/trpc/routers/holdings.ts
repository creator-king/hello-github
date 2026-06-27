import { TRPCError } from "@trpc/server";
import { eq, sql } from "drizzle-orm";
import { holdings, taxLots, priceHistory } from "@cfo/db";
import { multiply } from "@cfo/shared";
import { router, protectedProcedure, z } from "../init.js";

export const holdingsRouter = router({
  list: protectedProcedure
    .input(z.object({ accountId: z.string().uuid().optional() }))
    .query(async ({ input, ctx }) => {
      const rows = input.accountId
        ? await ctx.db.query.holdings.findMany({ where: eq(holdings.accountId, input.accountId) })
        : await ctx.db.query.holdings.findMany();

      return rows.map((h) => ({
        ...h,
        currentValue: h.currentPrice
          ? multiply(h.quantity, h.currentPrice)
          : null,
      }));
    }),

  create: protectedProcedure
    .input(
      z.object({
        accountId: z.string().uuid(),
        symbol: z.string().min(1).max(20).toUpperCase(),
        name: z.string().min(1).max(200),
        holdingType: z.enum(["stock", "etf", "mutual_fund", "bond", "cash", "rsu", "rsa"]),
        quantity: z.string().regex(/^\d+(\.\d{1,6})?$/),
        costBasis: z.string().regex(/^\d+(\.\d{1,2})?$/),
        vestingSchedule: z.array(z.object({
          grantDate: z.string(),
          vestDate: z.string(),
          quantity: z.string(),
          vestedQuantity: z.string(),
          grantPrice: z.string().optional(),
        })).optional(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const [holding] = await ctx.db
        .insert(holdings)
        .values(input)
        .returning();
      return holding;
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        quantity: z.string().optional(),
        costBasis: z.string().optional(),
        currentPrice: z.string().optional(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const { id, ...updates } = input;
      await ctx.db
        .update(holdings)
        .set({ ...updates, updatedAt: new Date() })
        .where(eq(holdings.id, id));
    }),

  portfolioSummary: protectedProcedure.query(async ({ ctx }) => {
    const rows = await ctx.db.query.holdings.findMany();

    let totalCostBasis = 0;
    let totalCurrentValue = 0;

    const byType: Record<string, { value: number; count: number }> = {};

    for (const h of rows) {
      const cv = h.currentPrice ? parseFloat(multiply(h.quantity, h.currentPrice)) : 0;
      const cb = parseFloat(h.costBasis);
      totalCostBasis += cb;
      totalCurrentValue += cv;

      if (!byType[h.holdingType]) byType[h.holdingType] = { value: 0, count: 0 };
      byType[h.holdingType]!.value += cv;
      byType[h.holdingType]!.count += 1;
    }

    return {
      totalCostBasis: totalCostBasis.toFixed(2),
      totalCurrentValue: totalCurrentValue.toFixed(2),
      totalGainLoss: (totalCurrentValue - totalCostBasis).toFixed(2),
      totalGainLossPercent: totalCostBasis > 0
        ? (((totalCurrentValue - totalCostBasis) / totalCostBasis) * 100).toFixed(2)
        : "0.00",
      byType,
      holdingCount: rows.length,
    };
  }),

  taxLots: protectedProcedure
    .input(z.object({ holdingId: z.string().uuid() }))
    .query(async ({ input, ctx }) => {
      return ctx.db.query.taxLots.findMany({
        where: eq(taxLots.holdingId, input.holdingId),
      });
    }),

  addTaxLot: protectedProcedure
    .input(
      z.object({
        holdingId: z.string().uuid(),
        acquiredDate: z.string(),
        quantity: z.string(),
        costBasisPerShare: z.string(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const acquiredDate = new Date(input.acquiredDate);
      const msPerYear = 365.25 * 24 * 60 * 60 * 1000;
      const lotType =
        Date.now() - acquiredDate.getTime() >= msPerYear ? "long_term" : "short_term";

      const [lot] = await ctx.db
        .insert(taxLots)
        .values({ ...input, acquiredDate, lotType })
        .returning();
      return lot;
    }),
});
