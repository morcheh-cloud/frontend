# syntax=docker/dockerfile:1
#
# Morche panel (Next.js, standalone output). Every request runs in the
# browser, which learns the backend's public address from /runtime-config.js,
# served from API_URL at run time (never cached), so one image works for
# everyone and changing API_URL takes effect on the next page load:
#   docker build -t morche-frontend .
#   docker run -e API_URL=https://api.example.com -p 3200:3200 morche-frontend
# Or bake a fallback address in (used when API_URL isn't set):
#   docker build --build-arg NEXT_PUBLIC_API_URL=https://api.example.com .

ARG NODE_VERSION=26.12.1
ARG PNPM_VERSION=12.8.1

# ---- dependencies -------------------------------------------------------------
FROM node:${NODE_VERSION}-slim AS deps
WORKDIR /app
ARG PNPM_VERSION
# Node 25+ ships without corepack.
RUN npm install -g pnpm@${PNPM_VERSION}
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# ---- build --------------------------------------------------------------------
FROM node:${NODE_VERSION}-slim AS build
WORKDIR /app
ARG PNPM_VERSION
RUN npm install -g pnpm@${PNPM_VERSION}
ARG NEXT_PUBLIC_API_URL=
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL} NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm build

# ---- runtime ------------------------------------------------------------------
FROM node:${NODE_VERSION}-slim
ARG NEXT_PUBLIC_API_URL=
LABEL org.opencontainers.image.source=https://github.com/morcheh-cloud/frontend \
      org.opencontainers.image.title="Morche panel" \
      org.opencontainers.image.description="Web panel for Morche: SSH-based server management and monitoring"
WORKDIR /app
# MORCHE_BUILT_API_URL only tells docker-entrypoint.sh whether API_URL may be
# left out.
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3200 HOSTNAME=0.0.0.0 \
    MORCHE_BUILT_API_URL=${NEXT_PUBLIC_API_URL}
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
COPY --chmod=0755 docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
USER node
EXPOSE 3200
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/login').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "server.js"]
