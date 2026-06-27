import { Worker } from "bullmq";
import { Redis } from "ioredis";
import { getDb } from "@cfo/db";
import { registerScheduledJobs, QUEUE_NAMES } from "./jobs/queues.js";

const db = getDb();
const redisUrl = process.env["REDIS_URL"] ?? "redis://localhost:6379";
const redis = new Redis(redisUrl, { maxRetriesPerRequest: 3 });

// Net worth snapshot worker
new Worker(
  QUEUE_NAMES.NET_WORTH_SNAPSHOT,
  async () => {
    const { holdings, accounts, accountBalances, netWorthSnapshots } = await import("@cfo/db");
    const { desc, eq } = await import("drizzle-orm");
    const { add } = await import("@cfo/shared");

    const allAccounts = await db.query.accounts.findMany({
      where: (a, { eq }) => eq(a.isActive, true),
    });

    let totalAssets = "0.00";
    let totalLiabilities = "0.00";
    const breakdown: Record<string, string> = {};

    for (const account of allAccounts) {
      const [latest] = await db
        .select()
        .from(accountBalances)
        .where(eq(accountBalances.accountId, account.id))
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
    await db.insert(netWorthSnapshots).values({
      snapshotDate: new Date(),
      totalAssets,
      totalLiabilities,
      netWorth,
      breakdown: JSON.stringify(breakdown),
    });

    console.log(`Net worth snapshot: ${netWorth}`);
  },
  { connection: redis, concurrency: 1 },
);

// Market prices worker — fetches current prices from Polygon.io for all held symbols
new Worker(
  QUEUE_NAMES.MARKET_PRICES,
  async () => {
    const { holdings, priceHistory } = await import("@cfo/db");
    const { eq } = await import("drizzle-orm");

    const apiKey = process.env["POLYGON_API_KEY"];
    if (!apiKey) { console.warn("POLYGON_API_KEY not set — skipping price update"); return; }

    const allHoldings = await db.query.holdings.findMany();
    const symbols = [...new Set(allHoldings.map((h) => h.symbol).filter((s) => s !== "CASH"))];

    for (const symbol of symbols) {
      try {
        const url = `https://api.polygon.io/v2/last/trade/${symbol}?apiKey=${apiKey}`;
        const res = await fetch(url);
        if (!res.ok) continue;
        const data = await res.json() as { results?: { p?: number } };
        const price = data.results?.p?.toFixed(4);
        if (!price) continue;

        await db
          .update(holdings)
          .set({ currentPrice: price, priceAsOf: new Date(), updatedAt: new Date() })
          .where(eq(holdings.symbol, symbol));
      } catch (err) {
        console.error(`Price fetch failed for ${symbol}:`, err);
      }
    }
  },
  { connection: redis, concurrency: 1 },
);

// Email notification worker
new Worker(
  QUEUE_NAMES.EMAIL_NOTIFICATION,
  async (job) => {
    const { subject, body, to } = job.data as {
      subject: string;
      body: string;
      to?: string;
    };

    const apiKey = process.env["RESEND_API_KEY"];
    const fromEmail = process.env["ALERT_EMAIL_FROM"] ?? "cfo@localhost";
    const toEmail = to ?? process.env["ALERT_EMAIL_TO"];

    if (!apiKey || !toEmail) { console.warn("Email not configured — skipping"); return; }

    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: fromEmail, to: toEmail, subject, html: `<pre>${body}</pre>` }),
    });
  },
  { connection: redis, concurrency: 2 },
);

// Register scheduled jobs (cron)
registerScheduledJobs(redis).catch(console.error);

console.log("Worker started — listening for jobs");
