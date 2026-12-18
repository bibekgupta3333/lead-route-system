# Repository Guidelines

## Project structure

Work from the monorepo root. Salesforce reads `apps/salesforce/force-app/main/default/`. Place Apex services and their tests in `classes/`, the Lead trigger in `triggers/`, and dashboard markup and styles in `lwc/leadDashboard/`. Edit dashboard TypeScript under `apps/salesforce/dashboard/src/`. The build generates ignored JavaScript beside the template. Keep repeatable learning exercises in `apps/salesforce/scripts/`.

Keep HTTP handlers in `apps/api/` and Salesforce delivery in `apps/worker/`. Import contracts and storage from `@leadroute/intake`. Keep unit tests with each app and cross-service tests in `tests/integration/`. Preserve Salesforce ownership of routing and keep intake keys server-side. Add `*.test.ts` cases for error paths and retries.

## Development and testing

Use Node 24.18.x and Java 17. Run `npm ci` after checkout. Run `npm run format` before `npm run check`. Checks build TypeScript, run Node tests, parse Apex, compile the LWC, validate XML and convert Salesforce source. Run `npm run setup` then `docker compose run --build --rm verify` for PostgreSQL tests. Verify org behavior separately.

In a fresh authenticated Developer Edition org, run `npm run deploy -- --target-org leadroute`, then `npm run test:apex -- --target-org leadroute`. Inspect coverage and run the rollback exercise in the [Salesforce guide](docs/guides/salesforce.md). Cover new routing branches and keep the 200-record governor limit test passing.

## Coding conventions

Aim for roughly 80% object-oriented design and 20% functional helpers. Give each service one responsibility. Keep normalization, ranking and row mapping deterministic. Extract shared behavior when it removes real duplication. Avoid queries and database writes inside record loops.

Use four spaces for Apex and two for TypeScript. Use PascalCase for classes, camelCase for methods and lower camel case for LWC folders. Name Apex tests `*Test.cls` and dashboard tests `*.test.mjs`.

## Contributions

Use the codebase-memory graph first for code discovery. Reindex after structural changes. Keep org credentials and real lead data out of Git. Use short imperative commits with the configured project email. Describe the behavior change, related issue, checks and any unverified org steps in each PR. Include a dashboard screenshot when available. Update the [WBS](docs/project/WBS.md) and changelog as work lands.
