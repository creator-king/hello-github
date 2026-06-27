import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { trpcServer } from "@trpc/server/adapters/hono";
import { Redis } from "ioredis";
import { getDb } from "@cfo/db";
import { appRouter } from "./trpc/router.js";
import { createContext } from "./trpc/context.js";
import { authMiddleware } from "./middleware/auth.js";
import { rateLimitMiddleware } from "./middleware/rate-limit.js";
import { handlePlaidWebhook } from "./webhooks/plaid.js";

const app = new Hono();
const db = getDb();

const redisUrl = process.env["REDIS_URL"] ?? "redis://localhost:6379";
const redis = new Redis(redisUrl, { maxRetriesPerRequest: 3 });

// Security headers on all responses
app.use("*", secureHeaders());

// Strict CORS — same-origin only for the API
app.use(
  "/api/*",
  cors({
    origin: process.env["APP_URL"] ?? "http://localhost:3000",
    allowHeaders: ["Content-Type", "x-trpc-source"],
    allowMethods: ["GET", "POST"],
    credentials: true,
  }),
);

// Global rate limit: 100 req/min per IP
app.use("*", rateLimitMiddleware(redis, { windowMs: 60_000, max: 100, keyPrefix: "rl:global" }));

// Tighter limit on auth endpoints: 10 req/min per IP
app.use(
  "/api/trpc/auth.*",
  rateLimitMiddleware(redis, { windowMs: 60_000, max: 10, keyPrefix: "rl:auth" }),
);

// Session resolution on every request
app.use("*", authMiddleware(db));

// tRPC routes
app.use(
  "/api/trpc/*",
  trpcServer({
    router: appRouter,
    createContext: (opts) => createContext(opts.req as unknown as Parameters<typeof createContext>[0], db, redis),
  }),
);

// Plaid webhook — separate from tRPC, signature-verified
app.post("/webhooks/plaid", (c) => handlePlaidWebhook(c, db, redis));

// Request size limit guard — reject bodies over 10MB before they reach tRPC
app.use("*", async (c, next) => {
  const contentLength = c.req.header("content-length");
  if (contentLength && parseInt(contentLength) > 10 * 1024 * 1024) {
    return c.json({ error: "Request too large" }, 413);
  }
  return next();
});

// Production error handler — never expose stack traces
app.onError((err, c) => {
  const isProduction = process.env["NODE_ENV"] === "production";
  console.error({ err: isProduction ? err.message : err });
  return c.json(
    { error: isProduction ? "An error occurred" : err.message },
    500,
  );
});

const port = parseInt(process.env["PORT"] ?? "3001");
console.log(`API server starting on port ${port}`);
serve({ fetch: app.fetch, port });
