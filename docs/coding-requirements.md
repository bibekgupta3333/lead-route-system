# Coding requirements

Treat 80% object-oriented and 20% functional as a design preference. Review responsibilities instead of counting lines.

- Keep mutable state scoped to a batch. RoundRobinService owns pool selection and writes. LeadRoutingService coordinates matching. The controller owns read queries.
- Use pure functions for transformations such as assignmentRow. Test missing owners, missing labels and unknown values without a Salesforce login.
- Keep one implementation of each rule. The retry job calls the same routing service as the trigger. Create an abstraction when two callers share a behavior or a platform boundary needs isolation.
- Bind SOQL variables, collect IDs in sets and index results with maps. Review every new query against the bulk test.
- Keep dashboard queries in user mode. Review permission sets alongside schema changes. Use synthetic fixtures.
- Include tests for new outcomes and failures. Require clean local checks before merging. Record actual org test results separately.
