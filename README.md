# LeadRoute

LeadRoute accepts inquiries through an Express 5 API or directly in Salesforce. PostgreSQL buffers API submissions. A TypeScript worker delivers them to Salesforce, where one Apex trigger owns account matching, rotation and queue fallback. A Lightning dashboard shows the results.

## Start the intake service

Use Node 24.18 and Docker Compose v2 from the repository root.

```sh
npm run setup
docker compose up --build --wait api
curl -fsS http://127.0.0.1:3100/ready
docker compose run --build --rm verify
```

Setup generates local secrets in an ignored `.env` and preserves an existing file. The default stack accepts durable jobs without Salesforce credentials. Jobs remain pending until you enable delivery. Follow the [API walkthrough](docs/intake.md) to submit a lead, inspect its status and connect the worker. See the [capacity experiment](docs/capacity.md) for the 10,000-user scenario and the [delivery decision](docs/adr/0002-intake.md) for failure handling.

## Start in a fresh Developer Edition org

1. [Create a Developer Edition org](https://developer.salesforce.com/signup) and verify your email. Use Node 24.18.x and Java 17. Open this folder in VS Code and install the recommended extensions.
2. Run the commands below from the repository root. Sign in as the demo administrator. Check the org shown during login before deploying. The trigger applies to **every new Lead** in that org.

```sh
npm ci
npm run check
npx sf org login web --alias leadroute
npm run deploy -- --target-org leadroute
npx sf org assign permset --name LeadRoute_Dashboard --target-org leadroute
npx sf org assign permset --name LeadRoute_Admin --target-org leadroute
npx sf org open --target-org leadroute
```

3. In Setup → Queues, edit **Default Sales** and add yourself. In Lightning App Builder, create an App Page, drag **LeadRoute Dashboard** onto it, save, activate and add it to the Sales app navigation.
4. Use a clean org with free-text countries. Existing duplicate blocking, Lead assignment rules or record-triggered flows can reject or reassign sample leads. Inspect these settings if the demo differs.

## Run the lab

```sh
npm run test:apex -- --target-org leadroute
npx sf apex run --file scripts/apex/bulk.apex --target-org leadroute
npx sf apex run --file scripts/apex/demo.apex --target-org leadroute
```

The bulk script inserts 200 leads, logs the query count, checks ownership and rolls back. The demo persists five synthetic leads. Run it once. Refresh the dashboard and compare these outcomes.

| Lead  | Company       | Expected result                                            |
| ----- | ------------- | ---------------------------------------------------------- |
| John  | Microsoft     | Matched to account owner                                   |
| David | Google        | Routed by USA rule                                         |
| Sarah | Barclays      | Routed by UK rule                                          |
| James | Microsoft     | Duplicate of John's email, still assigned to account owner |
| Alex  | Unmapped Demo | Queued in Default Sales                                    |

With no other leads, expect **5 total, 3 assigned and 1 duplicate**. The remaining record is queued. The seed uses the signed-in user for both countries. To see rotation, add a second active USA rule for a different eligible user in **App Launcher → Routing Rules** and insert two leads with new companies and distinct emails.

For the asynchronous exercise, add an active Canada rule for yourself, then run the command below. Check Setup → Apex Jobs, refresh and verify Alex changed to Routed.

```sh
npx sf apex run --file scripts/apex/retry.apex --target-org leadroute
```

## Explore the repository

Start with [architecture](docs/architecture.md), then trace the [routing algorithm](docs/system-design.md) against the [data model](docs/database.md). See the [decision record](docs/adr/0001-native-routing.md), [technology stack](docs/tech-stack.md), [coding requirements](docs/coding-requirements.md), [contributor guide](AGENTS.md), [task breakdown](docs/WBS.md), [project memory](docs/memory.md) and [changelog](CHANGELOG.md).
