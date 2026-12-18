# Architecture

```mermaid
flowchart LR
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

Open [LeadTrigger](../force-app/main/default/triggers/LeadTrigger.trigger). The before-insert event supplies a mutable list. [LeadRoutingService](../force-app/main/default/classes/LeadRoutingService.cls) changes those records in memory. Salesforce saves them as part of the original insert. Updating rotation state takes one separate bulk write when a rule is used.

The routing services need org-wide visibility for matching. They run without sharing and expose no Lightning methods. The dashboard controller uses sharing and user-mode queries so each viewer sees only accessible data. It returns totals and the latest 20 rows without returning email addresses.

## Deployment boundary

The npm workspace builds JavaScript into the Salesforce source directory. The CLI deploys that directory as one unit. The dashboard calls Apex on load and manual refresh. No application server or background polling is required.
