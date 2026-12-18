FROM node:24.18.0-bookworm-slim AS manifests
WORKDIR /app
COPY package*.json ./
COPY apps/api/package.json apps/api/
COPY apps/worker/package.json apps/worker/
COPY apps/salesforce/package.json apps/salesforce/
COPY packages/intake/package.json packages/intake/
COPY tests/package.json tests/

FROM manifests AS build
RUN npm ci -w @leadroute/api -w @leadroute/worker -w @leadroute/intake -w @leadroute/tests --no-audit --no-fund
COPY tsconfig*.json ./
COPY packages/intake packages/intake
COPY apps/api apps/api
COPY apps/worker apps/worker
COPY tests tests
RUN npm run build:services

FROM manifests AS runtime
RUN npm ci -w @leadroute/api -w @leadroute/worker -w @leadroute/intake --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/packages/intake/dist/src packages/intake/dist/src
COPY --from=build /app/apps/api/dist/src apps/api/dist/src
COPY --from=build /app/apps/worker/dist/src apps/worker/dist/src
USER node
CMD ["node","apps/api/dist/src/server.js"]
