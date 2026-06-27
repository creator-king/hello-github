"use client";
import { createTRPCReact } from "@trpc/react-query";
import type { AppRouter } from "@cfo/api/src/trpc/router";

export const trpc = createTRPCReact<AppRouter>();
