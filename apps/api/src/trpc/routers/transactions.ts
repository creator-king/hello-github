import { eq } from "drizzle-orm";
import { transactions, categories } from "@cfo/db";
import { getTransactions, getSpendingByCategory } from "@cfo/db/queries";
import { router, protectedProcedure, z } from "../init.js";

export const transactionsRouter = router({
  list: protectedProcedure
    .input(
      z.object({
        accountId: z.string().uuid().optional(),
        categoryId: z.string().uuid().optional(),
        from: z.string().optional(),
        to: z.string().optional(),
        search: z.string().optional(),
        limit: z.number().min(1).max(500).default(100),
        offset: z.number().min(0).default(0),
      }),
    )
    .query(async ({ input, ctx }) => {
      return getTransactions(ctx.db, {
        ...input,
        from: input.from ? new Date(input.from) : undefined,
        to: input.to ? new Date(input.to) : undefined,
      });
    }),

  create: protectedProcedure
    .input(
      z.object({
        accountId: z.string().uuid(),
        date: z.string(),
        amount: z.string().regex(/^-?\d+(\.\d{1,2})?$/),
        description: z.string().min(1).max(500),
        merchantName: z.string().max(200).optional(),
        categoryId: z.string().uuid().optional(),
        notes: z.string().max(1000).optional(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const [tx] = await ctx.db
        .insert(transactions)
        .values({
          accountId: input.accountId,
          date: new Date(input.date),
          amount: input.amount,
          description: input.description,
          merchantName: input.merchantName,
          categoryId: input.categoryId,
          notes: input.notes,
          source: "manual",
        })
        .returning();
      return tx;
    }),

  updateCategory: protectedProcedure
    .input(
      z.object({
        transactionIds: z.array(z.string().uuid()).min(1).max(100),
        categoryId: z.string().uuid().nullable(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      for (const id of input.transactionIds) {
        await ctx.db
          .update(transactions)
          .set({ categoryId: input.categoryId ?? undefined, updatedAt: new Date() })
          .where(eq(transactions.id, id));
      }
    }),

  spendingByCategory: protectedProcedure
    .input(z.object({ from: z.string(), to: z.string() }))
    .query(async ({ input, ctx }) => {
      return getSpendingByCategory(ctx.db, new Date(input.from), new Date(input.to));
    }),

  categories: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.select().from(categories).orderBy(categories.name);
  }),

  createCategory: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(100),
        type: z.enum(["income", "expense", "transfer"]),
        parentId: z.string().uuid().optional(),
        color: z.string().regex(/^#[0-9a-f]{6}$/i).default("#6366f1"),
        icon: z.string().optional(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const [cat] = await ctx.db
        .insert(categories)
        .values({ ...input, isSystem: false })
        .returning();
      return cat;
    }),
});
