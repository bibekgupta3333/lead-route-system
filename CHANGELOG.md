# Changelog

## Unreleased

- Added dashboard filters, paginated assignments, lead and user links, native lead creation and a narrow-screen layout.

- Added account matching, duplicate flags, country rotation, queue fallback and explicit asynchronous retry.
- Added the TypeScript Lightning dashboard, admin and viewer permissions, demo records and bulk checks.
- Added workspace tooling, GitHub checks, setup instructions and a three-day exercise plan.
- Added an Express 5 intake API, durable PostgreSQL queue, Salesforce delivery worker, Docker Compose and isolated traffic benchmark.

- Split the API, worker and Salesforce app into workspaces. Shared intake code and migrations now live in `packages/intake`.
- Deployed the dashboard tab, enforced representative selection with a validation rule and fixed user and queue owner names. Updated fixtures for country picklists.
