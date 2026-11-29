# Build from the repo root:  docker build -f apps/{{ inputs.name }}/Dockerfile .
FROM node:{{ config.node }}-alpine AS base
RUN corepack enable

FROM base AS pruner
WORKDIR /app
COPY . .
RUN pnpm dlx turbo@^2 prune @{{ config.scope }}/{{ inputs.name }} --docker

FROM base AS builder
WORKDIR /app
COPY --from=pruner /app/out/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
RUN pnpm turbo build --filter=@{{ config.scope }}/{{ inputs.name }}
# Keep only production deps for the runtime image
RUN pnpm --filter=@{{ config.scope }}/{{ inputs.name }} deploy --prod --legacy /out

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /out ./
COPY --from=builder /app/apps/{{ inputs.name }}/dist ./dist
ENV PORT={{ inputs.port }}
EXPOSE {{ inputs.port }}
CMD ["node", "dist/main"]
