import type { Context } from "hono";
import { createHmac, timingSafeEqual } from "crypto";
import type { Redis } from "ioredis";
import type { Db } from "@cfo/db";
import { getQueues, QUEUE_NAMES } from "../jobs/queues.js";
import type { PlaidWebhook } from "@cfo/shared";

export async function handlePlaidWebhook(c: Context, db: Db, redis: Redis) {
  const rawBody = await c.req.text();
  const signature = c.req.header("plaid-verification");

  // Verify HMAC-SHA256 signature
  const secret = process.env["PLAID_WEBHOOK_SECRET"];
  if (!secret) {
    console.error("PLAID_WEBHOOK_SECRET not configured");
    return c.json({ error: "Misconfigured" }, 500);
  }

  if (!signature) {
    return c.json({ error: "Missing signature" }, 401);
  }

  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const expectedBuf = Buffer.from(expected, "hex");
  const sigBuf = Buffer.from(signature, "hex");

  if (
    expectedBuf.length !== sigBuf.length ||
    !timingSafeEqual(expectedBuf, sigBuf)
  ) {
    console.warn("Plaid webhook signature mismatch");
    return c.json({ error: "Invalid signature" }, 401);
  }

  const payload = JSON.parse(rawBody) as PlaidWebhook;
  const queues = getQueues(redis);

  if (payload.webhook_type === "TRANSACTIONS") {
    if (
      payload.webhook_code === "SYNC_UPDATES_AVAILABLE" ||
      payload.webhook_code === "INITIAL_UPDATE"
    ) {
      // Find the account linked to this item and queue a sync
      const account = await db.query.accounts.findFirst({
        where: (a, { eq }) => eq(a.plaidItemId, payload.item_id),
      });
      if (account) {
        await queues[QUEUE_NAMES.PLAID_SYNC].add("plaid-sync", {
          accountId: account.id,
          itemId: payload.item_id,
        });
      }
    }
  }

  if (payload.webhook_type === "ITEM" && payload.webhook_code === "ERROR") {
    // Token expired or user revoked — queue an email notification
    await queues[QUEUE_NAMES.EMAIL_NOTIFICATION].add("email-notification", {
      subject: "Action required: Bank connection needs attention",
      body: `Your bank connection (item: ${payload.item_id}) has an error: ${payload.error?.error_message ?? "Unknown error"}. Please re-link your account.`,
    });
  }

  return c.json({ ok: true });
}
