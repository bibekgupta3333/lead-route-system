# Work breakdown structure

Checked items describe implemented source or completed local work. Org verification is tracked separately.

## Day 1 · Salesforce fundamentals

- [ ] Register and connect a Developer Edition org.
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
- [ ] Deploy with local Apex tests, inspect coverage and run the 200-lead rollback exercise.
- [ ] Activate the dashboard, confirm outcomes and verify the Canada retry.
