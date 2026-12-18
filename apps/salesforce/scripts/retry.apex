// Run after adding an active Canada rule. Only retry Alex from the demo.
Lead alex = [
    SELECT Id
    FROM Lead
    WHERE LastName = 'Alex' AND Company = 'Unmapped Demo' AND Routing_Status__c = 'Queued'
    LIMIT 1
];
System.debug(System.enqueueJob(new LeadRoutingJob(new Set<Id>{ alex.Id })));
