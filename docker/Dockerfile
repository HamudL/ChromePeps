# =============================================================================
# ChromePeps Production Dockerfile
# Multi-stage build for Next.js standalone + Prisma
# =============================================================================

# ---- Stage 1: Dependencies ----
FROM node:20-alpine AS deps
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

COPY package.json package-lock.json* yarn.lock* pnpm-lock.yaml* ./
COPY prisma ./prisma/
COPY prisma.config.ts ./

RUN \
  if [ -f yarn.lock ]; then yarn --frozen-lockfile; \
  elif [ -f package-lock.json ]; then npm ci; \
  elif [ -f pnpm-lock.yaml ]; then corepack enable pnpm && pnpm i --frozen-lockfile; \
  else npm install; \
  fi

# ---- Stage 2: Build ----
FROM node:20-alpine AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Generate Prisma Client (nach src/generated/prisma, siehe schema.prisma —
# .dockerignore hält einen lokalen Stand aus dem Build-Kontext heraus)
RUN npx prisma generate

# Build-time env vars (NEXT_PUBLIC_* are inlined into the JS bundle by Next.js,
# so they MUST be present during `npm run build`, not just at runtime).
ARG NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL}

# hCaptcha-Site-Key landet im Client-Bundle (auf /login + /register als
# Widget-sitekey). MUST be at build time.
ARG NEXT_PUBLIC_HCAPTCHA_SITE_KEY
ENV NEXT_PUBLIC_HCAPTCHA_SITE_KEY=${NEXT_PUBLIC_HCAPTCHA_SITE_KEY}

# Sentry build-time config — NEXT_PUBLIC_SENTRY_DSN is inlined into the client
# bundle, SENTRY_AUTH_TOKEN/ORG/PROJECT are needed by withSentryConfig to
# upload source maps during the build. Missing tokens fall back to no upload
# (the runtime SDK still works), so builds never hard-fail on Sentry.
ARG NEXT_PUBLIC_SENTRY_DSN
ENV NEXT_PUBLIC_SENTRY_DSN=${NEXT_PUBLIC_SENTRY_DSN}
ARG SENTRY_AUTH_TOKEN
ENV SENTRY_AUTH_TOKEN=${SENTRY_AUTH_TOKEN}
ARG SENTRY_ORG
ENV SENTRY_ORG=${SENTRY_ORG}
ARG SENTRY_PROJECT
ENV SENTRY_PROJECT=${SENTRY_PROJECT}

# Build Next.js (standalone output).
# V8 heap limit — builds run on GitHub Actions runners (7 GB RAM), not on the
# VPS, so we size for headroom rather than the VPS's 1.8 GB. 4096 MB is plenty
# for Next's typecheck + minification + source-map upload pass.
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
ENV NODE_OPTIONS="--max-old-space-size=4096"
RUN npm run build

# ---- Stage 3: Production Runner ----
FROM node:20-alpine AS runner
WORKDIR /app

# OpenSSL: von Prisma-CLI-Komponenten (Schema-Engine für migrate/db push)
# weiterhin benötigt
RUN apk add --no-cache openssl

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Security: non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# --- COPY ORDER MATTERS ---
# 1. Full node_modules FIRST (for Prisma CLI, migrate, seed, ts-node)
#
# BEWUSSTER TRADE-OFF (Image-Größe vs. Deploy-Sicherheit): Das Image schleppt
# die kompletten node_modules inkl. devDependencies mit, obwohl Next.js
# standalone (Schritt 2) eigentlich reichen würde. Grund: deploy.sh führt vor
# jedem Cutover `npx prisma migrate deploy` + `npx prisma db push` IN DIESEM
# IMAGE aus, und `prisma db seed` braucht ts-node + tsconfig — `prisma`,
# `ts-node` und `typescript` sind devDependencies. Ein `npm ci --omit=dev`
# würde genau diese CLIs entfernen; `npx` würde sie dann beim Deploy ad-hoc
# aus dem Netz nachinstallieren (Versions-Drift, Deploy-Bruch bei Registry-
# Ausfall). Bekannte Projekt-Falle: Prisma-Engines im standalone-Output
# (siehe outputFileTracingIncludes in next.config.ts).
# Sicherer zukünftiger Umbau (separater PR, nicht hier): prisma/ts-node nach
# dependencies verschieben ODER Migrations über ein dediziertes Migrate-Image
# laufen lassen, dann hier auf reines standalone-Layout umstellen.
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules

# 2. Standalone output SECOND — its traced node_modules overwrites/merges
#    on top of the full set. This ensures server.js gets the exact deps it traced.
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./

# 3. Static assets (client JS bundles, CSS, fonts — not in standalone output)
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# 4. Public assets
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# 4b. Ensure uploads directory exists with correct ownership for runtime writes
RUN mkdir -p /app/public/uploads/products && chown -R nextjs:nodejs /app/public/uploads

# 5. Prisma schema + migrations (for prisma migrate deploy / db push)
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
# 5b. Prisma-CLI-Konfiguration (seit Prisma 7 Quelle der Datenbank-URL für
#     migrate deploy / db push / db seed)
COPY --from=builder --chown=nextjs:nodejs /app/prisma.config.ts ./prisma.config.ts

# 5c. Generierter Prisma-Client (Generator "prisma-client", TypeScript-Quellen
#     unter src/generated/prisma). server.js braucht ihn nicht — Next hat ihn
#     beim Build mitkompiliert —, aber `prisma db seed` (ts-node prisma/seed.ts)
#     importiert ihn direkt.
COPY --from=builder --chown=nextjs:nodejs /app/src/generated ./src/generated

# 6. Config files needed for prisma db seed (ts-node needs tsconfig, seed reads package.json)
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json
COPY --from=builder --chown=nextjs:nodejs /app/tsconfig.json ./tsconfig.json

USER nextjs
EXPOSE 3000

# Liveness-Probe gegen /api/health/live (gepufferte JSON-Antwort, kein
# React-Streaming) statt gegen /. Vorher triggerte der wget-Abbruch auf der
# gestreamten Startseite ~1000×/Tag den harmlosen Node-Webstreams-Fehler
# `transformAlgorithm is not a function` in Sentry. /api/health/live ist
# bewusst DB-/Redis-frei, damit ein kurzer DB-Hänger keine Neustart-Schleife
# auslöst (Readiness läuft separat über /api/health).
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3000/api/health/live || exit 1

CMD ["node", "server.js"]
