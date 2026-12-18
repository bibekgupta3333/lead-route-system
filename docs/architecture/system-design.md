# Routing system design

## Insert path

1. Collect unique nonblank emails and companies using trimmed, lowercase keys. Query existing leads once. Add each incoming email to the same set in input order. A repeated email sets the Duplicate label. Blank emails never collide.
2. Fetch matching accounts in creation order. Keep the oldest match with an active owner, breaking ties by record ID. A match takes priority over country.
3. For remaining countries, lock active rules for active users with SOQL `FOR UPDATE`. Choose an unused rule first, then the least recently assigned rule. Resolve ties by rule ID.
4. Advance the selected timestamp beyond the latest in its pool. Save changed rules once. This maintains order even within one second.
5. Resolve Default Sales once if any leads lack an owner. Apply Duplicate as the final status while retaining the chosen owner.

## Query budget

A batch uses at most four routing queries for existing emails, accounts, rules and the queue. Account-only batches skip rule locking. The 200-lead test expects two DML statements for country routing, counting the original insert and the rule update. Additional org automation shares these limits.

## Retry and limitations

An administrator explicitly enqueues a retry after adding a rule. The job locks requested unconverted records still marked Queued and owned by Default Sales. It excludes the retry IDs from the existing-email query and updates the selected records in one transaction.

Duplicate detection is advisory. Concurrent inserts can miss each other. A duplicate assigned to the queue keeps its Duplicate label and needs manual review. Missing queue configuration or lock failures can roll back an insert. The dashboard aggregates all visible leads, including older unclassified ones. Use a small learning org.
