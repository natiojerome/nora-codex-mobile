ARG NODE_IMAGE=node:24-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530
FROM ${NODE_IMAGE} AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.json tsconfig.base.json ./
COPY packages ./packages
COPY mcps ./mcps
COPY apps ./apps
RUN npm ci --include=dev --ignore-scripts
COPY server ./server
COPY tests ./tests
COPY scripts ./scripts
RUN npm run check && npm run build:backend && npm prune --omit=dev --ignore-scripts

FROM ${NODE_IMAGE} AS runtime
ARG CODEX_VERSION=0.167.0
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates git util-linux bubblewrap \
    && rm -rf /var/lib/apt/lists/* \
    && npm install --global @openai/codex@${CODEX_VERSION} --ignore-scripts \
    && npm cache clean --force
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/packages ./packages
COPY --from=build /app/mcps ./mcps
COPY profile ./profile
COPY scripts/nora-request.mjs ./scripts/nora-request.mjs
COPY deploy/entrypoint.sh /usr/local/bin/nora-entrypoint
RUN chmod 0755 /usr/local/bin/nora-entrypoint
ENTRYPOINT ["nora-entrypoint"]
CMD ["api"]
