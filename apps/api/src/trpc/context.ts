import type { Context as HonoContext } from "hono";
import type { Db } from "@cfo/db";
import type { Redis } from "ioredis";

export type AppContext = {
  db: Db;
  redis: Redis;
  userId: string | null;
  sessionId: string | null;
  ipAddress: string;
  userAgent: string;
};

export function createContext(
  c: HonoContext,
  db: Db,
  redis: Redis,
): AppContext {
  return {
    db,
    redis,
    userId: c.get("userId") as string | null ?? null,
    sessionId: c.get("sessionId") as string | null ?? null,
    ipAddress: c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ?? c.req.raw.url,
    userAgent: c.req.header("user-agent") ?? "",
  };
}

export type Context = AppContext;
