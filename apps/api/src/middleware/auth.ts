import type { Context, Next } from "hono";
import { createHash } from "crypto";
import { getCookie } from "hono/cookie";
import { eq, gt } from "drizzle-orm";
import { sessions } from "@cfo/db";
import type { Db } from "@cfo/db";

const SESSION_IDLE_MS = 15 * 60 * 1000;

export function authMiddleware(db: Db) {
  return async (c: Context, next: Next) => {
    const token = getCookie(c, "session");
    if (!token) {
      c.set("userId", null);
      c.set("sessionId", null);
      return next();
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");
    const now = new Date();

    const session = await db.query.sessions.findFirst({
      where: (s, { and, eq, gt }) =>
        and(eq(s.tokenHash, tokenHash), gt(s.expiresAt, now)),
    });

    if (!session) {
      c.set("userId", null);
      c.set("sessionId", null);
      return next();
    }

    // Enforce idle timeout
    const idleExpiry = new Date(session.lastActiveAt.getTime() + SESSION_IDLE_MS);
    if (now > idleExpiry) {
      await db.delete(sessions).where(eq(sessions.id, session.id));
      c.set("userId", null);
      c.set("sessionId", null);
      return next();
    }

    // Rotate session activity timestamp
    await db
      .update(sessions)
      .set({ lastActiveAt: now })
      .where(eq(sessions.id, session.id));

    c.set("userId", session.userId);
    c.set("sessionId", session.id);
    return next();
  };
}
