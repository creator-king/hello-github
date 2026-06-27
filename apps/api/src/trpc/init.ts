import { initTRPC, TRPCError } from "@trpc/server";
import { z } from "zod";
import type { Context } from "./context.js";

const t = initTRPC.context<Context>().create({
  errorFormatter({ shape, error }) {
    // Never expose internal details in production
    if (process.env["NODE_ENV"] === "production") {
      return {
        ...shape,
        message: "An error occurred",
        data: {
          ...shape.data,
          stack: undefined,
          path: shape.data?.path,
          code: shape.data?.code,
        },
      };
    }
    return shape;
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;

// All financial data routes require authentication
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.userId) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Not authenticated" });
  }
  return next({ ctx: { ...ctx, userId: ctx.userId } });
});

export { z };
