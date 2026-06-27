import { and, eq, gte, lte, sql } from "drizzle-orm";
import { budgets, transactions } from "@cfo/db";
import { startOfMonth, endOfMonth } from "@cfo/shared";
import { router, protectedProcedure, z } from "../init.js";

export const budgetsRouter = router({
  list: protectedProcedure
    .input(
      z.object({
        month: z.string().optional(), // YYYY-MM, defaults to current month
      }),
    )
    .query(async ({ input, ctx }) => {
      const date = input.month ? new Date(`${input.month}-01`) : new Date();
      const start = startOfMonth(date);
      const end = endOfMonth(date);

      return ctx.db.query.budgets.findMany({
        where: and(
          gte(budgets.periodStart, start),
          lte(budgets.periodEnd, end),
        ),
        with: { category: true },
      });
    }),

  create: protectedProcedure
    .input(
      z.object({
        categoryId: z.string().uuid(),
        amount: z.string().regex(/^\d+(\.\d{1,2})?$/),
        period: z.enum(["monthly", "yearly"]).default("monthly"),
        periodStart: z.string(),
        periodEnd: z.string(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const [budget] = await ctx.db
        .insert(budgets)
        .values({
          ...input,
          periodStart: new Date(input.periodStart),
          periodEnd: new Date(input.periodEnd),
        })
        .returning();
      return budget;
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        amount: z.string().regex(/^\d+(\.\d{1,2})?$/),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      await ctx.db
        .update(budgets)
        .set({ amount: input.amount, updatedAt: new Date() })
        .where(eq(budgets.id, input.id));
    }),

  // Budget vs. actual for a given month
  summary: protectedProcedure
    .input(z.object({ month: z.string().optional() }))
    .query(async ({ input, ctx }) => {
      const date = input.month ? new Date(`${input.month}-01`) : new Date();
      const start = startOfMonth(date);
      const end = endOfMonth(date);

      const [budgetRows, spendingRows] = await Promise.all([
        ctx.db.query.budgets.findMany({
          where: and(gte(budgets.periodStart, start), lte(budgets.periodEnd, end)),
          with: { category: true },
        }),
        ctx.db
          .select({
            categoryId: transactions.categoryId,
            actual: sql<string>`ABS(SUM(${transactions.amount}))`,
          })
          .from(transactions)
          .where(
            and(
              gte(transactions.date, start),
              lte(transactions.date, end),
              sql`${transactions.amount} < 0`,
            ),
          )
          .groupBy(transactions.categoryId),
      ]);

      const actualByCat = new Map(spendingRows.map((r) => [r.categoryId, r.actual]));

      return budgetRows.map((b) => ({
        ...b,
        actual: actualByCat.get(b.categoryId) ?? "0.00",
        remaining: (
          parseFloat(b.amount) - parseFloat(actualByCat.get(b.categoryId) ?? "0")
        ).toFixed(2),
      }));
    }),
});
