# Work breakdown structure

Checked items describe implemented source or completed local work. Org verification is tracked separately.

## Day 1 · Salesforce fundamentals

- [x] Register and connect a Developer Edition org.
- [ ] Install the recommended VS Code extensions and verify the bundled CLI login.
- [ ] Run the seed script and inspect the sample account, leads and representative.
- [x] Implement the before-insert trigger and account matching.

## Day 2 · Routing

- [x] Define routing rules, permission sets and the default queue.
- [x] Detect duplicate emails within a batch and across stored leads.
- [x] Implement country rotation and persist ordering.
- [x] Add a Queueable retry for queued leads.

## Day 3 · Dashboard and validation

- [x] Build the dashboard and run local model tests.
- [x] Write Apex service and controller tests.
- [x] Deploy with local Apex tests, inspect coverage and run the 200-lead rollback exercise.
- [x] Deploy the dashboard tab and verify all five outcomes in a rolled-back transaction.
- [x] Verify dashboard filters, record links, list navigation and layout on desktop and narrow screens.
- [ ] Verify the Canada retry with persistent demo records.

## External intake

- [x] Implement Express intake, durable idempotency and worker retries.
- [x] Verify the Compose stack with PostgreSQL and mock Salesforce responses.
- [x] Benchmark 10,000 synthetic submissions in isolation.
- [ ] Verify ownership and duplicate recovery with a real Salesforce integration user.
- [ ] Validate sustained mixed traffic, org quotas and recovery under realistic deployment limits.

## Repository organization

- [x] Separate applications, shared intake code, deployment tooling and cross-service tests.
