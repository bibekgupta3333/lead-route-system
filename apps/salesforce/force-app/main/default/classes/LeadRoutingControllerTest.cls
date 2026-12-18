@IsTest
private class LeadRoutingControllerTest {
    @IsTest
    static void reportsZeroWithoutLeads() {
        Map<String, Object> snapshot = LeadRoutingController.getDashboard();
        Assert.areEqual(0, snapshot.get('total'));
        Assert.isTrue(((List<Lead>) snapshot.get('recent')).isEmpty());
    }

    @IsTest
    static void countsAllOutcomesBeyondRecentPage() {
        Account company = new Account(Name = 'Example Industries');
        insert company;
        List<Lead> leads = new List<Lead>();
        for (Integer i = 0; i < 22; i++) {
            leads.add(new Lead(LastName = 'Sample ' + i, Company = company.Name));
        }
        insert leads;
        leads[0].Routing_Status__c = 'Duplicate';
        leads[1].Routing_Status__c = 'Queued';
        leads[2].Routing_Status__c = 'Routed';
        update new List<Lead>{ leads[0], leads[1], leads[2] };

        Test.startTest();
        Map<String, Object> snapshot = LeadRoutingController.getDashboard();
        Test.stopTest();
        Assert.areEqual(22, snapshot.get('total'));
        Assert.areEqual(20, snapshot.get('assigned'));
        Assert.areEqual(1, snapshot.get('duplicates'));
        List<Lead> rows = (List<Lead>) snapshot.get('recent');
        Assert.areEqual(20, rows.size());
        Assert.areEqual(company.Name, rows[0].Company);
        Assert.isNotNull(rows[0].Owner.Name);
    }
}
