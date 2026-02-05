# ============================================================================
# Clawnchpad Dockerfile — Multi-stage build for Railway
# ============================================================================
# Key design: Next.js standalone output + custom server (Socket.io on same port)
#
# The custom server (src/server/index.ts) wraps Next.js with Socket.io.
# We use esbuild to bundle it (resolving relative imports like handlers.ts
# and prisma client), then replace the standalone server.js with our bundle.
# ============================================================================

# ---------------------------------------------------------------------------
# Stage 1: Dependencies
# ---------------------------------------------------------------------------
FROM node:20-alpine AS deps

RUN corepack enable && corepack prepare pnpm@10.20.0 --activate

WORKDIR /app

# Copy dependency manifests
COPY package.json pnpm-lock.yaml ./

# Copy prisma schema so prisma generate works
COPY prisma ./prisma/

# Force flat node_modules layout (no pnpm symlinks) for Docker compatibility
RUN echo "node-linker=hoisted" > .npmrc

# Install all dependencies (including devDependencies for build stage)
RUN pnpm install --frozen-lockfile

# ---------------------------------------------------------------------------
# Stage 2: Builder
# ---------------------------------------------------------------------------
FROM node:20-alpine AS builder

# Build arguments for NEXT_PUBLIC_* env vars (must be set at build time for Next.js)
ARG NEXT_PUBLIC_SOLANA_RPC_URL
ARG NEXT_PUBLIC_SOCKET_URL

# Convert ARGs to ENVs so Next.js can embed them during build
ENV NEXT_PUBLIC_SOLANA_RPC_URL=$NEXT_PUBLIC_SOLANA_RPC_URL
ENV NEXT_PUBLIC_SOCKET_URL=$NEXT_PUBLIC_SOCKET_URL

RUN apk add --no-cache libc6-compat

WORKDIR /app

# Copy deps from previous stage
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/package.json ./package.json
COPY --from=deps /app/pnpm-lock.yaml ./pnpm-lock.yaml

# Copy full source
COPY . .

# Generate Prisma client
RUN ./node_modules/.bin/prisma generate

# Build Next.js (produces .next/standalone with traced node_modules)
RUN ./node_modules/.bin/next build

# Bundle the custom server with esbuild.
# - Relative imports (./socket/handlers, ../../lib/prisma/client) are resolved
# - `next` is external: it's available in standalone node_modules
# - `@prisma/client` and `.prisma/client` are external: they have native binaries
#   and are already traced into standalone node_modules by Next.js
# - socket.io is NOT external: it's bundled in since the standalone tracer may
#   not include it (only server code uses it, not Next.js pages)
RUN ./node_modules/.bin/esbuild src/server/index.ts \
      --bundle \
      --platform=node \
      --target=node20 \
      --format=cjs \
      --outfile=dist/server.js \
      --external:next \
      --external:@prisma/client \
      --external:.prisma/client

# Create isolated prisma CLI install with all transitive deps for the runner.
# Reads the exact resolved version from node_modules so it stays in sync with
# the lockfile. This avoids npx downloading latest (potentially breaking) at startup.
RUN PRISMA_VER=$(node -e "console.log(require('./node_modules/prisma/package.json').version)") && \
    mkdir -p /prisma-cli && cd /prisma-cli && \
    npm init -y --silent 2>/dev/null && \
    npm install --save-exact "prisma@${PRISMA_VER}" 2>&1 | tail -3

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

# Remove any Prisma entries from standalone (may be incomplete or stale)
RUN rm -rf node_modules/@prisma node_modules/.prisma

# Copy Prisma generated client from builder's flat node_modules
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@prisma ./node_modules/@prisma

# Copy isolated prisma CLI (with all transitive deps) for db push at startup.
# Must be under its own node_modules/ so Node resolves deps within this tree
# before walking up to /app/node_modules/ (which has @prisma/client but not
# the CLI's transitive deps like effect, c12, etc.)
COPY --from=builder --chown=nextjs:nodejs /prisma-cli/node_modules ./prisma_cli/node_modules

# Replace the default standalone server.js with our compiled custom server
# that includes Socket.io support
COPY --from=builder --chown=nextjs:nodejs /app/dist/server.js ./server.js

USER nextjs

EXPOSE 3000

# Start the custom server (Next.js + Socket.io on same port)
CMD ["node", "server.js"]
