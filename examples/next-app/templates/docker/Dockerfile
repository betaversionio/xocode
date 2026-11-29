# Build from the repo root:  docker build -f apps/{{ inputs.name }}/Dockerfile .
FROM node:{{ config.node }}-alpine AS base
RUN corepack enable

# 1. Prune the monorepo to this app and its workspace deps
FROM base AS pruner
WORKDIR /app
COPY . .
RUN pnpm dlx turbo@^2 prune @{{ config.scope }}/{{ inputs.name }} --docker

# 2. Install (cached on lockfile) and build
FROM base AS builder
WORKDIR /app
COPY --from=pruner /app/out/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
RUN pnpm turbo build --filter=@{{ config.scope }}/{{ inputs.name }}

# 3. Run the standalone server
FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
USER nextjs
COPY --from=builder --chown=nextjs:nodejs /app/apps/{{ inputs.name }}/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/{{ inputs.name }}/.next/static ./apps/{{ inputs.name }}/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/{{ inputs.name }}/public ./apps/{{ inputs.name }}/public
ENV PORT={{ inputs.port }} HOSTNAME=0.0.0.0
EXPOSE {{ inputs.port }}
CMD ["node", "apps/{{ inputs.name }}/server.js"]
