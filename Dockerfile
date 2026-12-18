FROM node:24.18.0-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
COPY packages/api/package.json packages/api/
COPY packages/dashboard/package.json packages/dashboard/
RUN npm ci --workspace @leadroute/api --include-workspace-root=false --no-audit --no-fund
COPY packages/api packages/api
RUN npm run build -w @leadroute/api

FROM node:24.18.0-bookworm-slim AS runtime
WORKDIR /app
COPY package*.json ./
COPY packages/api/package.json packages/api/
COPY packages/dashboard/package.json packages/dashboard/
RUN npm ci --workspace @leadroute/api --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/packages/api/dist/src packages/api/dist/src
USER node
WORKDIR /app/packages/api
CMD ["node","dist/src/server.js"]
