# ---------- base (Ubuntu Jammy, x86_64) ----------
FROM node:18-bullseye-slim AS base
ENV DEBIAN_FRONTEND=noninteractive
# (optional) make npm a bit gentler under tight limits
ENV NPM_CONFIG_JOBS=1 UV_THREADPOOL_SIZE=1

# Install MySQL client (works fine on Jammy)
RUN set -eux; \
    apt-get update; \
    #apt-get install -y --no-install-recommends default-mysql-client; \
    rm -rf /var/lib/apt/lists/*

# ---------- deps ----------
FROM base AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production && npm cache clean --force

# ---------- builder ----------
FROM base AS builder
WORKDIR /app
# Copy all sources (ensure you have a good .dockerignore)
COPY . .
# Install ALL deps for build (devDependencies included)
RUN npm ci && npm cache clean --force
ENV NEXT_TELEMETRY_DISABLED=1
# Prisma client generation (needs schema + deps)
RUN npx prisma generate
# Build Next.js application
RUN npm run build

# ---------- runner ----------
FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Non-root user
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

# Production node_modules
COPY --from=deps /app/node_modules ./node_modules

# Built app + assets
COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# Runtime files
COPY --chown=nextjs:nodejs package*.json ./
COPY --chown=nextjs:nodejs next.config.mjs ./

# Prisma bits (generated client + schema)
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma

USER nextjs
EXPOSE 3000
CMD ["npm", "start"]

