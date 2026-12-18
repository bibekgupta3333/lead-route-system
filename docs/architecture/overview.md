# Architecture

```mermaid
flowchart LR
    Site[Trusted website backend] --> API[Express API]
    API -->|Save before 202| Jobs[(PostgreSQL)]
    Jobs -->|Lease| Worker[TypeScript worker]
    Worker -->|REST with external ID| Entry
    CRMUser[CRM user] --> Entry
    Entry[Lead insert] --> Trigger[LeadTrigger]
    Trigger --> Service[LeadRoutingService]
    Service -->|Read| CRM[Lead, Account and User]
    Service --> Rotation[RoundRobinService]
    Rotation -->|Lock and update| Rules[Routing_Rule__c]
    Service -->|Set owner and status| Record[Lead]
    Job[LeadRoutingJob] -->|Retry queued records| Service
    Record --> Controller[LeadRoutingController]
    Controller --> Dashboard[leadDashboard]
```

## Follow a transaction

Open [LeadTrigger](../../apps/salesforce/force-app/main/default/triggers/LeadTrigger.trigger). The before-insert event supplies a mutable list. [LeadRoutingService](../../apps/salesforce/force-app/main/default/classes/LeadRoutingService.cls) changes those records in memory. Salesforce saves them as part of the original insert. Updating rotation state takes one separate bulk write when a rule is used.

The routing services need org-wide visibility for matching. They run without sharing and expose no Lightning methods. The dashboard controller uses sharing and user-mode queries so each viewer sees only accessible data. It returns totals and 20 rows per page in descending creation order without returning email addresses.

## Deployment boundary

The npm workspace builds JavaScript into the Salesforce source directory. The CLI deploys that directory as one unit. The dashboard calls Apex on load, refresh, filter changes and pagination. Direct CRM entry works independently of the API. External intake uses two processes built from the same Dockerfile. Only the worker receives Salesforce credentials. Only the API receives the intake key. See the [intake contract](../guides/intake.md).
