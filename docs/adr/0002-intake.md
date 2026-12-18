# ADR 0002 · Accept external inquiries asynchronously

**Accepted**

## Constraints

A partner needs a stable receipt during Salesforce outages. A timeout after a successful insert can cause a retry to consume another routing turn. Different people at the same company must still be able to submit inquiries.

## Decision

Commit one PostgreSQL job before returning HTTP 202. Keep receipt lookup, idempotency and scheduling in one database transaction on submit. Use short row locks for competing workers and release them before network I/O. The API and worker have separate workspaces and share the intake contract and database implementation.

Deliver at least once using the same unique external ID. Recover a conflicting insertion by reading the existing Lead. Avoid a blind upsert that could overwrite a rep's edits. Keep email duplicate detection in Apex because an email address does not identify a transport retry.

## Trade-offs

This adds a database, credential rotation and eventual consistency. It avoids a separate message broker and a database-to-broker consistency problem. If polling or table maintenance starts dominating the database, measure queue latency, lock waits and write volume before adding another system.
