import { TRPCError } from "@trpc/server";
import { eq, desc } from "drizzle-orm";
import { accounts, accountBalances, auditLogs } from "@cfo/db";
import { router, protectedProcedure, z } from "../init.js";

export const accountsRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.query.accounts.findMany({
      where: eq(accounts.isActive, true),
      orderBy: [desc(accounts.createdAt)],
    });
  }),

  get: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ input, ctx }) => {
      const account = await ctx.db.query.accounts.findFirst({
        where: eq(accounts.id, input.id),
      });
      if (!account) throw new TRPCError({ code: "NOT_FOUND" });
      return account;
    }),

  create: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(100),
        institution: z.enum(["chase", "schwab", "vanguard", "marcus", "fidelity", "other"]),
        accountType: z.enum([
          "checking", "savings", "brokerage", "retirement_401k", "ira",
          "roth_ira", "rsu", "rsa", "credit_card", "loan", "other",
        ]),
        currency: z.string().default("USD"),
        initialBalance: z.string().optional(),
        metadata: z.record(z.unknown()).optional(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const [account] = await ctx.db
        .insert(accounts)
        .values({
          name: input.name,
          institution: input.institution,
          accountType: input.accountType,
          currency: input.currency,
          isManual: true,
          metadata: input.metadata ?? {},
        })
        .returning();

      if (!account) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      if (input.initialBalance) {
        await ctx.db.insert(accountBalances).values({
          accountId: account.id,
          balance: input.initialBalance,
          asOfDate: new Date(),
          source: "manual",
        });
      }

      await ctx.db.insert(auditLogs).values({
        action: "account_created",
        ipAddress: ctx.ipAddress,
        metadata: { accountId: account.id, institution: input.institution },
      });

      return account;
    }),

  updateBalance: protectedProcedure
    .input(
      z.object({
        accountId: z.string().uuid(),
        balance: z.string().regex(/^-?\d+(\.\d{1,2})?$/),
        asOfDate: z.string().optional(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const account = await ctx.db.query.accounts.findFirst({
        where: eq(accounts.id, input.accountId),
      });
      if (!account) throw new TRPCError({ code: "NOT_FOUND" });

      await ctx.db.insert(accountBalances).values({
        accountId: input.accountId,
        balance: input.balance,
        asOfDate: input.asOfDate ? new Date(input.asOfDate) : new Date(),
        source: "manual",
      });

      await ctx.db.insert(auditLogs).values({
        action: "balance_edited",
        ipAddress: ctx.ipAddress,
        metadata: { accountId: input.accountId },
      });
    }),

  getBalanceHistory: protectedProcedure
    .input(z.object({ accountId: z.string().uuid(), days: z.number().default(90) }))
    .query(async ({ input, ctx }) => {
      const since = new Date();
      since.setDate(since.getDate() - input.days);
      return ctx.db.query.accountBalances.findMany({
        where: eq(accountBalances.accountId, input.accountId),
        orderBy: [desc(accountBalances.asOfDate)],
      });
    }),

  deactivate: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ input, ctx }) => {
      await ctx.db
        .update(accounts)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(accounts.id, input.id));
      await ctx.db.insert(auditLogs).values({
        action: "account_deactivated",
        ipAddress: ctx.ipAddress,
        metadata: { accountId: input.id },
      });
    }),
});
