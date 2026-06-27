import { Queue } from "bullmq";
import type { Redis } from "ioredis";

// Queue name constants — used by both producers and workers
export const QUEUE_NAMES = {
  PLAID_SYNC: "plaid-sync",
  MARKET_PRICES: "market-prices",
  ALERT_CHECK: "alert-check",
  NET_WORTH_SNAPSHOT: "net-worth-snapshot",
  AI_RECOMMENDATIONS: "ai-recommendations",
  DOCUMENT_PROCESS: "document-process",
  EMAIL_NOTIFICATION: "email-notification",
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

// Job data shapes
export type PlaidSyncJobData = { accountId: string; itemId: string };
export type MarketPricesJobData = { symbols: string[] };
export type AlertCheckJobData = { alertId?: string }; // undefined = check all active
export type NetWorthSnapshotJobData = Record<string, never>;
export type AiRecommendationsJobData = { type?: string };
export type DocumentProcessJobData = { uploadBatchId: string };
export type EmailNotificationJobData = {
  subject: string;
  body: string;
  to?: string;
};

let _queues: Record<QueueName, Queue> | undefined;

export function getQueues(redis: Redis) {
  if (_queues) return _queues;
  const connection = redis;

  _queues = {
    [QUEUE_NAMES.PLAID_SYNC]: new Queue(QUEUE_NAMES.PLAID_SYNC, { connection }),
    [QUEUE_NAMES.MARKET_PRICES]: new Queue(QUEUE_NAMES.MARKET_PRICES, { connection }),
    [QUEUE_NAMES.ALERT_CHECK]: new Queue(QUEUE_NAMES.ALERT_CHECK, { connection }),
    [QUEUE_NAMES.NET_WORTH_SNAPSHOT]: new Queue(QUEUE_NAMES.NET_WORTH_SNAPSHOT, { connection }),
    [QUEUE_NAMES.AI_RECOMMENDATIONS]: new Queue(QUEUE_NAMES.AI_RECOMMENDATIONS, { connection }),
    [QUEUE_NAMES.DOCUMENT_PROCESS]: new Queue(QUEUE_NAMES.DOCUMENT_PROCESS, { connection }),
    [QUEUE_NAMES.EMAIL_NOTIFICATION]: new Queue(QUEUE_NAMES.EMAIL_NOTIFICATION, { connection }),
  } as Record<QueueName, Queue>;

  return _queues;
}
