import { eq } from "drizzle-orm";
import { savingsGoals } from "@cfo/db";
import { router, protectedProcedure, z } from "../init.js";

export const savingsRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.query.savingsGoals.findMany({
      orderBy: (g, { desc }) => [desc(g.priority)],
    });
  }),

  create: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(100),
        targetAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
        targetDate: z.string().optional(),
        linkedAccountId: z.string().uuid().optional(),
        category: z
          .enum(["emergency_fund", "vacation", "home_purchase", "education", "retirement", "other"])
          .default("other"),
        priority: z.enum(["low", "medium", "high"]).default("medium"),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const [goal] = await ctx.db
        .insert(savingsGoals)
        .values({
          ...input,
          targetDate: input.targetDate ? new Date(input.targetDate) : undefined,
        })
        .returning();
      return goal;
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        currentAmount: z.string().optional(),
        targetAmount: z.string().optional(),
        targetDate: z.string().optional(),
        priority: z.enum(["low", "medium", "high"]).optional(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const { id, ...updates } = input;
      await ctx.db
        .update(savingsGoals)
        .set({
          ...updates,
          targetDate: updates.targetDate ? new Date(updates.targetDate) : undefined,
          updatedAt: new Date(),
        })
        .where(eq(savingsGoals.id, id));
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ input, ctx }) => {
      await ctx.db.delete(savingsGoals).where(eq(savingsGoals.id, input.id));
    }),
});
