# ADR 0001 · Route leads in the insert transaction

**Accepted**

## Context

The exercise should show how Salesforce applies ownership, shares governor limits across a transaction and coordinates state across batches.

## Decision

Use a thin before-insert trigger, Apex services, standard CRM records and one custom rule object. Store the rotation order on locked rules. Reserve Queueable Apex for explicit retries. Compile the TypeScript dashboard locally.

## Consequences

The initial owner is available when the insert completes. Failed inserts roll back rotation changes in the transaction. Busy countries may contend for locks. A separate asynchronous router would introduce a period of provisional ownership and require additional recovery logic. Revisit that option only if measured contention justifies it.
