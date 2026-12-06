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
COPY apps/storefront/package.json ./apps/storefront/package.json
COPY apps/wholesale/package.json ./apps/wholesale/package.json
COPY apps/backend/package.json ./apps/backend/package.json
RUN pnpm install --frozen-lockfile --prod=false

# Builder stage
FROM base AS builder
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY apps/wholesale ./apps/wholesale
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=dependencies /app/apps/wholesale/node_modules ./apps/wholesale/node_modules

WORKDIR /app/apps/wholesale

# The storefront and wholesale images share one set of Coolify variables, and
# Coolify passes those as build args that win over the compose file's. So values
# that differ between the two sites need names the storefront doesn't use.
ARG WHOLESALE_URL=http://localhost:8001
ARG WHOLESALE_PUBLISHABLE_KEY=pk_placeholder_build_time
ARG NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://localhost:9000
ARG NEXT_PUBLIC_DEFAULT_REGION=us
ARG NEXT_PUBLIC_STRIPE_KEY=""
ARG NEXT_PUBLIC_STRIPE_CA_KEY=""
ARG NEXT_PUBLIC_FAIRE_DIRECT_URL=""
ARG NEXT_PUBLIC_FAIRE_DIRECT_URL_CA=""
ARG NEXT_PUBLIC_RETAIL_URL=https://guiruimatcha.com
ARG NEXT_PUBLIC_DEPLOY_ENV=production
ARG NEXT_PUBLIC_STANDING_ORDERS_ENABLED=false
ARG NEXT_PUBLIC_POSTHOG_KEY=""
ARG NEXT_PUBLIC_POSTHOG_HOST=/ingest

ENV NEXT_PUBLIC_MEDUSA_BACKEND_URL=$NEXT_PUBLIC_MEDUSA_BACKEND_URL
ENV NEXT_PUBLIC_BASE_URL=$WHOLESALE_URL
ENV NEXT_PUBLIC_DEFAULT_REGION=$NEXT_PUBLIC_DEFAULT_REGION
ENV NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=$WHOLESALE_PUBLISHABLE_KEY
ENV NEXT_PUBLIC_STRIPE_KEY=$NEXT_PUBLIC_STRIPE_KEY
ENV NEXT_PUBLIC_STRIPE_CA_KEY=$NEXT_PUBLIC_STRIPE_CA_KEY
ENV NEXT_PUBLIC_FAIRE_DIRECT_URL=$NEXT_PUBLIC_FAIRE_DIRECT_URL
ENV NEXT_PUBLIC_FAIRE_DIRECT_URL_CA=$NEXT_PUBLIC_FAIRE_DIRECT_URL_CA
ENV NEXT_PUBLIC_RETAIL_URL=$NEXT_PUBLIC_RETAIL_URL
ENV NEXT_PUBLIC_DEPLOY_ENV=$NEXT_PUBLIC_DEPLOY_ENV
ENV NEXT_PUBLIC_STANDING_ORDERS_ENABLED=$NEXT_PUBLIC_STANDING_ORDERS_ENABLED
ENV NEXT_PUBLIC_POSTHOG_KEY=$NEXT_PUBLIC_POSTHOG_KEY
ENV NEXT_PUBLIC_POSTHOG_HOST=$NEXT_PUBLIC_POSTHOG_HOST
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

RUN pnpm build

# Runner stage
FROM node:22-alpine AS runner
RUN apk add --no-cache curl libc6-compat

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8001
ENV HOSTNAME="0.0.0.0"
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copy standalone output and static assets
COPY --from=builder /app/apps/wholesale/public ./apps/wholesale/public
COPY --from=builder --chown=nextjs:nodejs /app/apps/wholesale/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/wholesale/.next/static ./apps/wholesale/.next/static

USER nextjs
EXPOSE 8001

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
  CMD curl -f http://localhost:8001/ || exit 1

CMD ["node", "apps/wholesale/server.js"]
