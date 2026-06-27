import { TRPCError } from "@trpc/server";
import { desc, eq, isNull, gt } from "drizzle-orm";
import Anthropic from "@anthropic-ai/sdk";
import { aiRecommendations, auditLogs } from "@cfo/db";
import { router, protectedProcedure, z } from "../init.js";

const MODEL = "claude-sonnet-4-5";

function getAnthropicClient() {
  const apiKey = process.env["ANTHROPIC_API_KEY"];
  if (!apiKey) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "AI unavailable" });
  return new Anthropic({ apiKey });
}

// Never send raw PII to Claude — summarize and anonymize
function buildPortfolioContext(holdings: unknown[], accounts: unknown[]) {
  return {
    accountCount: (accounts as unknown[]).length,
    holdingSummary: (holdings as Array<{
      symbol: string;
      holdingType: string;
      quantity: string;
      costBasis: string;
      currentPrice?: string;
    }>).map((h) => ({
      symbol: h.symbol,
      type: h.holdingType,
      quantity: h.quantity,
      costBasis: h.costBasis,
      currentPrice: h.currentPrice ?? "unknown",
    })),
  };
}

export const aiRouter = router({
  listRecommendations: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.query.aiRecommendations.findMany({
      where: (r, { isNull }) => isNull(r.dismissedAt),
      orderBy: [desc(aiRecommendations.generatedAt)],
      limit: 10,
    });
  }),

  generate: protectedProcedure
    .input(
      z.object({
        type: z.enum(["rebalance", "tax_loss_harvest", "savings_optimization", "general"]),
        userContext: z
          .string()
          .max(500)
          .optional()
          .describe("Optional extra context from user"),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const client = getAnthropicClient();

      const [allHoldings, allAccounts] = await Promise.all([
        ctx.db.query.holdings.findMany(),
        ctx.db.query.accounts.findMany({ where: (a, { eq }) => eq(a.isActive, true) }),
      ]);

      const portfolioContext = buildPortfolioContext(allHoldings, allAccounts);

      const systemPrompt = `You are a personal financial advisor assistant for a single user's CFO application.
Provide concise, actionable financial analysis.
Always caveat that recommendations are for informational purposes and not professional financial advice.
Format your response as JSON with: { "recommendation": "narrative text", "actions": [{ "type": "buy|sell|rebalance|review", "symbol": "optional", "reasoning": "why" }] }`;

      const userMessage = `Analyze my portfolio and provide ${input.type} recommendations.

Portfolio context (anonymized):
${JSON.stringify(portfolioContext, null, 2)}

${input.userContext ? `Additional context: ${input.userContext}` : ""}`;

      const message = await client.messages.create({
        model: MODEL,
        max_tokens: 1024,
        system: systemPrompt,
        messages: [{ role: "user", content: userMessage }],
      });

      const content = message.content[0];
      if (content?.type !== "text") {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Unexpected AI response" });
      }

      let parsed: { recommendation: string; actions?: unknown[] };
      try {
        parsed = JSON.parse(content.text) as typeof parsed;
      } catch {
        parsed = { recommendation: content.text, actions: [] };
      }

      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

      const [rec] = await ctx.db
        .insert(aiRecommendations)
        .values({
          type: input.type,
          expiresAt,
          contextSnapshot: portfolioContext as Record<string, unknown>,
          recommendation: parsed.recommendation,
          actions: (parsed.actions ?? []) as import("@cfo/db").AiRecommendationAction[],
        })
        .returning();

      await ctx.db.insert(auditLogs).values({
        action: "recommendation_generated",
        ipAddress: ctx.ipAddress,
        metadata: { type: input.type, recommendationId: rec?.id },
      });

      return rec;
    }),

  dismiss: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ input, ctx }) => {
      await ctx.db
        .update(aiRecommendations)
        .set({ dismissedAt: new Date() })
        .where(eq(aiRecommendations.id, input.id));
    }),

  markActedOn: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ input, ctx }) => {
      await ctx.db
        .update(aiRecommendations)
        .set({ actedOnAt: new Date() })
        .where(eq(aiRecommendations.id, input.id));
    }),
});
