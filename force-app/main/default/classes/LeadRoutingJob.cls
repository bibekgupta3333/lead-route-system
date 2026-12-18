// An administrator can retry a set of queued leads after configuring more rules.
public with sharing class LeadRoutingJob implements Queueable {
    private Set<Id> leadIds;

    public LeadRoutingJob(Set<Id> leadIds) {
        this.leadIds = leadIds;
    }

    public void execute(QueueableContext context) {
        Id queueId = LeadRoutingService.defaultQueueId();
        List<Lead> pending = [
            SELECT Company, Country, Email
            FROM Lead
            WHERE
                Id IN :leadIds
                AND Routing_Status__c = 'Queued'
                AND IsConverted = FALSE
                AND OwnerId = :queueId
            FOR UPDATE
        ];
        LeadRoutingService.assignLeads(pending);
        update pending;
    }
}
