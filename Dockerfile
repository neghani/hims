# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
WORKDIR /app

FROM base AS deps
# prisma schema + config must exist before `npm ci` (package.json postinstall runs `prisma generate`)
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma7.config.ts ./
RUN npm ci --legacy-peer-deps

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Placeholders for `next build` (Prisma client is created at import time; no DB connection during build)
ENV DATABASE_URL=postgresql://hims:hims@postgres:5432/hims?schema=public
ENV AUTH_SECRET=build-time-placeholder-secret-32chars
ENV AUTH_KEYCLOAK_ID=hims-app
ENV AUTH_KEYCLOAK_SECRET=build-placeholder
ENV AUTH_KEYCLOAK_ISSUER=http://localhost:8080/realms/hims
RUN npx prisma generate
RUN npm run build
RUN npx esbuild src/worker/outbox-relay.ts --bundle --platform=node --target=node22 --packages=external --outfile=worker/outbox-relay.js

FROM base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

# Writable directory for lab result uploads (mounted as a named volume in compose).
RUN mkdir -p /app/uploads && chown nextjs:nodejs /app/uploads

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma7.config.ts ./
COPY --from=builder /app/worker/outbox-relay.js ./worker/outbox-relay.js
COPY --from=builder /app/src/generated ./src/generated

USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
CMD ["node", "server.js"]