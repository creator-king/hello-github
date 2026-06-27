# ── Stage 1: deps ────────────────────────────────────────────────────────────
FROM node:22-alpine AS deps
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* ./
COPY packages/db/package.json ./packages/db/
COPY packages/shared/package.json ./packages/shared/
COPY apps/web/package.json ./apps/web/
COPY apps/api/package.json ./apps/api/
RUN pnpm install --frozen-lockfile

# ── Stage 2: build ───────────────────────────────────────────────────────────
FROM node:22-alpine AS builder
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages/db/node_modules ./packages/db/node_modules
COPY --from=deps /app/packages/shared/node_modules ./packages/shared/node_modules
COPY --from=deps /app/apps/web/node_modules ./apps/web/node_modules
COPY --from=deps /app/apps/api/node_modules ./apps/api/node_modules
COPY . .
RUN pnpm --filter @cfo/shared build
RUN pnpm --filter @cfo/db build
RUN pnpm --filter @cfo/api build
RUN pnpm --filter @cfo/web build

# ── Stage 3: production image ─────────────────────────────────────────────────
FROM node:22-alpine AS runner
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app
ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 cfo
USER cfo

COPY --from=builder --chown=cfo:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=cfo:nodejs /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=cfo:nodejs /app/apps/web/public ./apps/web/public
COPY --from=builder --chown=cfo:nodejs /app/apps/api/dist ./apps/api/dist
COPY --from=builder --chown=cfo:nodejs /app/apps/api/node_modules ./apps/api/node_modules

RUN mkdir -p /app/uploads
EXPOSE 3000 3001

CMD ["sh", "-c", "node apps/api/dist/index.js & node apps/web/server.js"]
