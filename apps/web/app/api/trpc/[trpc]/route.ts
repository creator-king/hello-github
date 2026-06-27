import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "@cfo/api/src/trpc/router";
import { createContext } from "@cfo/api/src/trpc/context";
import { getDb } from "@cfo/db";
import { Redis } from "ioredis";

let redis: Redis | undefined;
function getRedis() {
  if (!redis) {
    redis = new Redis(process.env["REDIS_URL"] ?? "redis://localhost:6379");
  }
  return redis;
}

const handler = (request: Request) =>
  fetchRequestHandler({
    endpoint: "/api/trpc",
    req: request,
    router: appRouter,
    createContext: (opts) =>
      createContext(opts.req as unknown as Parameters<typeof createContext>[0], getDb(), getRedis()),
  });

export { handler as GET, handler as POST };
