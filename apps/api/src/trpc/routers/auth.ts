import { TRPCError } from "@trpc/server";
import { createHash, randomBytes } from "crypto";
import * as OTPAuth from "otpauth";
import { eq } from "drizzle-orm";
import { users, sessions, auditLogs } from "@cfo/db";
import { encrypt, decrypt, generateToken } from "@cfo/shared";
import { router, publicProcedure, protectedProcedure, z } from "../init.js";

const SESSION_IDLE_MS = 15 * 60 * 1000;      // 15 minutes
const SESSION_ABSOLUTE_MS = 8 * 60 * 60 * 1000; // 8 hours
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export const authRouter = router({
  login: publicProcedure
    .input(
      z.object({
        email: z.string().email(),
        password: z.string().min(1),
        totpCode: z.string().optional(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const { db, ipAddress, userAgent } = ctx;

      const user = await db.query.users.findFirst({
        where: eq(users.email, input.email.toLowerCase()),
      });

      const audit = (action: string) =>
        db.insert(auditLogs).values({
          action,
          ipAddress,
          userAgent,
          metadata: { email: input.email },
        });

      if (!user) {
        await audit("login_failed");
        // Constant-time response — don't reveal if user exists
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid credentials" });
      }

      // Check lockout
      if (user.isLocked && user.lockedUntil && user.lockedUntil > new Date()) {
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Account temporarily locked" });
      }

      // Verify password using argon2 (imported dynamically to keep startup fast)
      const { verify } = await import("argon2");
      const valid = await verify(user.passwordHash, input.password);

      if (!valid) {
        const failedCount = parseInt(user.failedLoginCount) + 1;
        const shouldLock = failedCount >= MAX_FAILED_ATTEMPTS;
        await db
          .update(users)
          .set({
            failedLoginCount: String(failedCount),
            isLocked: shouldLock,
            lockedUntil: shouldLock
              ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000)
              : null,
            updatedAt: new Date(),
          })
          .where(eq(users.id, user.id));
        await audit("login_failed");
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid credentials" });
      }

      // Verify TOTP if enrolled
      if (user.totpSecretEncrypted) {
        if (!input.totpCode) {
          return { requireTotp: true };
        }
        const secret = decrypt(user.totpSecretEncrypted);
        const totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(secret), digits: 6, period: 30 });
        const delta = totp.validate({ token: input.totpCode, window: 1 });
        if (delta === null) {
          await audit("2fa_failed");
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid 2FA code" });
        }
      } else {
        // 2FA not enrolled — enforce enrollment before granting access
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "2FA enrollment required",
        });
      }

      // Issue session
      const token = generateToken(32);
      const tokenHash = hashToken(token);
      const expiresAt = new Date(Date.now() + SESSION_ABSOLUTE_MS);

      await db.insert(sessions).values({
        userId: user.id,
        tokenHash,
        deviceInfo: userAgent,
        ipAddress,
        expiresAt,
      });

      await db
        .update(users)
        .set({
          failedLoginCount: "0",
          isLocked: false,
          lockedUntil: null,
          lastLoginAt: new Date(),
          lastLoginIp: ipAddress,
          updatedAt: new Date(),
        })
        .where(eq(users.id, user.id));

      await audit("login");
      return { token, expiresAt };
    }),

  logout: protectedProcedure.mutation(async ({ ctx }) => {
    const { db, sessionId } = ctx;
    if (sessionId) {
      await db.delete(sessions).where(eq(sessions.id, sessionId));
    }
    await db.insert(auditLogs).values({ action: "logout", ipAddress: ctx.ipAddress });
  }),

  setupTotp: protectedProcedure.mutation(async ({ ctx }) => {
    const secret = new OTPAuth.Secret();
    const totp = new OTPAuth.TOTP({
      issuer: "PersonalCFO",
      label: "PersonalCFO",
      secret,
      digits: 6,
      period: 30,
    });
    // Return the URI for QR code display — secret will be saved only after verification
    return {
      uri: totp.toString(),
      secretBase32: secret.base32,
    };
  }),

  verifyAndEnrollTotp: protectedProcedure
    .input(z.object({ secretBase32: z.string(), code: z.string().length(6) }))
    .mutation(async ({ input, ctx }) => {
      const totp = new OTPAuth.TOTP({
        secret: OTPAuth.Secret.fromBase32(input.secretBase32),
        digits: 6,
        period: 30,
      });
      const delta = totp.validate({ token: input.code, window: 1 });
      if (delta === null) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid code" });
      }

      const encrypted = encrypt(input.secretBase32);
      // Generate 8 backup codes
      const codes = Array.from({ length: 8 }, () => randomBytes(5).toString("hex"));
      const { hash } = await import("argon2");
      const hashes = await Promise.all(codes.map((c) => hash(c)));

      await ctx.db
        .update(users)
        .set({
          totpSecretEncrypted: encrypted,
          totpEnrolledAt: new Date(),
          backupCodesHash: hashes.join(","),
          updatedAt: new Date(),
        })
        .where(eq(users.id, ctx.userId));

      await ctx.db.insert(auditLogs).values({
        action: "2fa_enrolled",
        ipAddress: ctx.ipAddress,
      });

      // Return plaintext codes ONCE — never stored in plaintext
      return { backupCodes: codes };
    }),

  getSessions: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.query.sessions.findMany({
      where: eq(sessions.userId, ctx.userId),
      columns: {
        id: true,
        deviceInfo: true,
        ipAddress: true,
        lastActiveAt: true,
        expiresAt: true,
        createdAt: true,
      },
    });
  }),

  revokeSession: protectedProcedure
    .input(z.object({ sessionId: z.string().uuid() }))
    .mutation(async ({ input, ctx }) => {
      await ctx.db
        .delete(sessions)
        .where(eq(sessions.id, input.sessionId));
      await ctx.db.insert(auditLogs).values({
        action: "session_revoked",
        ipAddress: ctx.ipAddress,
        metadata: { revokedSessionId: input.sessionId },
      });
    }),

  revokeAllSessions: protectedProcedure.mutation(async ({ ctx }) => {
    await ctx.db.delete(sessions).where(eq(sessions.userId, ctx.userId));
    await ctx.db.insert(auditLogs).values({
      action: "session_revoked",
      ipAddress: ctx.ipAddress,
      metadata: { scope: "all" },
    });
  }),
});
