# Salesforce setup and routing lab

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

3. In Setup → Queues, edit **Default Sales** and add yourself. Open **App Launcher → LeadRoute Dashboard**. The deployed Lightning tab is visible with the dashboard permission set.
4. Use a clean org. When country picklists are enabled, use the configured country integration values on both leads and rules. Existing duplicate blocking, Lead assignment rules or record-triggered flows can reject or reassign sample leads. Inspect these settings if the demo differs.

## Run the lab

```sh
npm run test:apex -- --target-org leadroute
npx sf apex run --file apps/salesforce/scripts/bulk.apex --target-org leadroute
npx sf apex run --file apps/salesforce/scripts/demo.apex --target-org leadroute
```

The bulk script inserts 200 leads, logs the query count, checks ownership and rolls back. The demo persists five synthetic leads. Run it once. Refresh the dashboard and compare these outcomes.

| Lead  | Company       | Expected result                                            |
| ----- | ------------- | ---------------------------------------------------------- |
| John  | Microsoft     | Matched to account owner                                   |
| David | Google        | Routed by United States rule                               |
| Sarah | Barclays      | Routed by United Kingdom rule                              |
| James | Microsoft     | Duplicate of John's email, still assigned to account owner |
| Alex  | Unmapped Demo | Queued in Default Sales                                    |

With no other leads, expect **5 total, 3 assigned and 1 duplicate**. The remaining record is queued. The seed uses the signed-in user for both countries. To see rotation, add a second active United States rule for a different eligible user in **App Launcher → Routing Rules** and insert two leads with new companies and distinct emails.

For the asynchronous exercise, add an active Canada rule for yourself, then run the command below. Check Setup → Apex Jobs, refresh and verify Alex changed to Routed.

```sh
npx sf apex run --file apps/salesforce/scripts/retry.apex --target-org leadroute
```
