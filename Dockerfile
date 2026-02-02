# ============================================================================
# Clawnchpad Dockerfile — Multi-stage build for Railway
# ============================================================================
# Key design: Next.js standalone output + custom server (Socket.io on same port)
#
# The custom server (src/server/index.ts) wraps Next.js with Socket.io.
# We use esbuild to bundle it (resolving relative imports like handlers.ts
# and prisma client), then replace the standalone server.js with our bundle.
#
# TODO: The @metaplex-foundation/genesis dependency uses a local file path
#       (file:/Users/kelliott/ChatTGE/genesis/clients/js). For production
#       deployment, this package must be published to npm or the source files
#       must be copied into the Docker build context. For now, the build may
#       fail on this dependency — publish genesis-js or vendor it first.
# ============================================================================

# ---------------------------------------------------------------------------
# Stage 1: Dependencies
# ---------------------------------------------------------------------------
FROM node:20-alpine AS deps

RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

WORKDIR /app

# Copy dependency manifests
COPY package.json pnpm-lock.yaml ./

# Copy prisma schema so prisma generate works
COPY prisma ./prisma/

# Install all dependencies (including devDependencies for build stage)
RUN pnpm install --frozen-lockfile

# ---------------------------------------------------------------------------
# Stage 2: Builder
# ---------------------------------------------------------------------------
FROM node:20-alpine AS builder

RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
RUN apk add --no-cache libc6-compat

WORKDIR /app

# Copy deps from previous stage
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/package.json ./package.json
COPY --from=deps /app/pnpm-lock.yaml ./pnpm-lock.yaml

# Copy full source
COPY . .

# Generate Prisma client
RUN pnpm db:generate

# Build Next.js (produces .next/standalone with traced node_modules)
RUN pnpm build

# Bundle the custom server with esbuild.
# - Relative imports (./socket/handlers, ../../lib/prisma/client) are resolved
# - `next` is external: it's available in standalone node_modules
# - `@prisma/client` and `.prisma/client` are external: they have native binaries
#   and are already traced into standalone node_modules by Next.js
# - socket.io is NOT external: it's bundled in since the standalone tracer may
#   not include it (only server code uses it, not Next.js pages)
RUN npx esbuild src/server/index.ts \
      --bundle \
      --platform=node \
      --target=node20 \
      --format=cjs \
      --outfile=dist/server.js \
      --external:next \
      --external:@prisma/client \
      --external:.prisma/client

# ---------------------------------------------------------------------------
# Stage 3: Runner
# ---------------------------------------------------------------------------
FROM node:20-alpine AS runner

RUN apk add --no-cache libc6-compat
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Copy the standalone output (includes node_modules with traced deps + Next.js)
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./

# Copy static assets that Next.js needs at runtime
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Copy public directory
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# Copy Prisma schema (needed for potential db:push / migrations at startup)
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma

# Ensure Prisma generated client is available.
# The standalone tracer should include @prisma/client + .prisma/client in
# node_modules, but let's be safe and copy the generated engine files.
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@prisma ./node_modules/@prisma

# Replace the default standalone server.js with our compiled custom server
# that includes Socket.io support
COPY --from=builder --chown=nextjs:nodejs /app/dist/server.js ./server.js

USER nextjs

EXPOSE 3000

# Start the custom server (Next.js + Socket.io on same port)
CMD ["node", "server.js"]
