import type { Redis } from "ioredis";
import { getQueues, QUEUE_NAMES } from "./queues.js";

export async function registerScheduledJobs(redis: Redis) {
  const queues = getQueues(redis);

  // Daily net worth snapshot at 11pm
  await queues[QUEUE_NAMES.NET_WORTH_SNAPSHOT].upsertJobScheduler(
    "daily-net-worth",
    { pattern: "0 23 * * *" },
    { name: "net-worth-snapshot", data: {} },
  );

  // Market price refresh every 5 minutes during US market hours (Mon-Fri 9:30-16:00 ET)
  await queues[QUEUE_NAMES.MARKET_PRICES].upsertJobScheduler(
    "market-hours-prices",
    { pattern: "*/5 9-16 * * 1-5" },
    { name: "market-prices", data: { symbols: [] } }, // worker fetches all held symbols
  );

  // EOD price refresh at 4:30pm ET weekdays
  await queues[QUEUE_NAMES.MARKET_PRICES].upsertJobScheduler(
    "eod-prices",
    { pattern: "30 16 * * 1-5" },
    { name: "market-prices-eod", data: { symbols: [] } },
  );

  // Alert check every 15 minutes during market hours
  await queues[QUEUE_NAMES.ALERT_CHECK].upsertJobScheduler(
    "alert-check",
    { pattern: "*/15 9-16 * * 1-5" },
    { name: "alert-check", data: {} },
  );

  // Weekly AI recommendations (Sunday 8pm)
  await queues[QUEUE_NAMES.AI_RECOMMENDATIONS].upsertJobScheduler(
    "weekly-ai-recs",
    { pattern: "0 20 * * 0" },
    { name: "ai-recommendations", data: {} },
  );

  console.log("Scheduled jobs registered");
}
