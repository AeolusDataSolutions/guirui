FROM node:22-alpine AS base

RUN apk add --no-cache libc6-compat curl
RUN corepack enable && corepack prepare pnpm@9.15.2 --activate

WORKDIR /app

# Dependencies stage
FROM base AS dependencies
ENV NODE_ENV=development
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# pnpm needs the patch files (patchedDependencies) to resolve the lockfile.
COPY patches ./patches
COPY apps/backend/package.json ./apps/backend/package.json
COPY apps/storefront/package.json ./apps/storefront/package.json
COPY apps/wholesale/package.json ./apps/wholesale/package.json
RUN pnpm install --frozen-lockfile --prod=false

# Builder stage
FROM base AS builder
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY apps/backend ./apps/backend
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=dependencies /app/apps/backend/node_modules ./apps/backend/node_modules

WORKDIR /app/apps/backend
RUN pnpm build

# Production runner stage
FROM node:22-alpine AS runner
RUN apk add --no-cache curl libc6-compat
RUN corepack enable && corepack prepare pnpm@9.15.2 --activate

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=9000

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 medusa

# Copy workspace configuration and dependencies. --chown sets the owner while copying:
# a later `chown -R` would store all of node_modules a second time (2.4 GB per image).
COPY --chown=medusa:nodejs --from=builder /app/package.json /app/pnpm-workspace.yaml /app/pnpm-lock.yaml ./
COPY --chown=medusa:nodejs --from=builder /app/node_modules ./node_modules
COPY --chown=medusa:nodejs --from=builder /app/apps/backend/package.json ./apps/backend/
COPY --chown=medusa:nodejs --from=builder /app/apps/backend/node_modules ./apps/backend/node_modules
COPY --chown=medusa:nodejs --from=builder /app/apps/backend/.medusa ./apps/backend/.medusa
COPY --chown=medusa:nodejs --from=builder /app/apps/backend/medusa-config.* ./apps/backend/
COPY --chown=medusa:nodejs --from=builder /app/apps/backend/tsconfig.json ./apps/backend/
COPY --chown=medusa:nodejs --from=builder /app/apps/backend/src ./apps/backend/src

COPY --chown=medusa:nodejs scripts/docker-backend-entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh && mkdir -p /app/apps/backend/public && \
    chown medusa:nodejs /app /app/apps /app/apps/backend /app/apps/backend/public

USER medusa
EXPOSE 9000

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
  CMD curl -f http://localhost:9000/health || exit 1

ENTRYPOINT ["/app/entrypoint.sh"]
CMD ["start"]
