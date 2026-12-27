FROM node:24-bookworm-slim AS build
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@12.4.1 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# eve loads agent.ts while it builds, and the Vertex client needs a project name there.
# A database address there makes it build with Postgres storage for chats.
# These values are only for the build. Cloud Run sets the real ones.
RUN GOOGLE_CLOUD_PROJECT=build-only WORKFLOW_POSTGRES_URL=postgres://build-only pnpm build && pnpm prune --prod

FROM node:24-bookworm-slim
# Chromium opens websites and draws the ads. Python runs only in the Google sandbox.
RUN apt-get update \
  && apt-get install -y --no-install-recommends chromium chromium-sandbox fonts-liberation python3 python3-pil python3-numpy \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production CHROME_PATH=/usr/bin/chromium
COPY --from=build --chown=node:node /app ./
USER node
EXPOSE 8080
CMD ["node", "server/front.mjs"]
