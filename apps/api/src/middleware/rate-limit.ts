import type { Context, Next } from "hono";
import type { Redis } from "ioredis";

export function rateLimitMiddleware(
  redis: Redis,
  opts: { windowMs: number; max: number; keyPrefix?: string },
) {
  return async (c: Context, next: Next) => {
    const ip = c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const key = `${opts.keyPrefix ?? "rl"}:${ip}`;

    const current = await redis.incr(key);
    if (current === 1) {
      await redis.pexpire(key, opts.windowMs);
    }

    if (current > opts.max) {
      return c.json({ error: "Too many requests" }, 429);
    }

    return next();
  };
}
