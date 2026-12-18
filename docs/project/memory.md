# Project memory

LeadRoute is a personal Salesforce learning lab. Start with the Microsoft account match, then step through a country rule and a queue retry. Keep exercises runnable with one active sales user.

- Use `bibekgupta3333@gmail.com` for project Git authorship and commits.
- The local CLI alias in the examples is `leadroute`. Org authentication stays on the developer machine.
- The demo assumes a fresh data set with United States, United Kingdom and Canada as country values. James intentionally shares John's email. A shared company alone does not indicate a duplicate.
- The dashboard counts only Matched and Routed as assigned. Duplicate and Queued records still have owners.
- Record org verification in [WBS](WBS.md). Keep durable decisions in [ADRs](../adr/0001-native-routing.md).
- Compose runs an optional external intake service. The CRM path still works alone. Never point the benchmark at a production database.
