@IsTest
private class LeadRoutingServiceTest {
    private static Routing_Rule__c rule(String country, Id representative) {
        return new Routing_Rule__c(
            Name = country + ' rep',
            Country__c = country,
            Representative__c = representative,
            Active__c = true
        );
    }

    @IsTest
    static void matchesAccountBeforeRulesAndFlagsOnlyRepeatedEmails() {
        insert new Account(Name = 'Microsoft');
        insert rule('USA', UserInfo.getUserId());
        Lead existing = new Lead(
            LastName = 'John',
            Company = 'Microsoft',
            Email = 'john@example.com'
        );
        insert existing;
        List<Lead> incoming = new List<Lead>{
            new Lead(Company = 'MICROSOFT', Country = 'USA', Email = 'JOHN@example.com'),
            new Lead(Company = 'Microsoft', Country = 'USA', Email = 'second@example.com'),
            new Lead(Company = 'Microsoft', Country = 'USA', Email = 'Second@example.com'),
            new Lead(Company = 'Microsoft', Country = 'USA'),
            new Lead(Company = 'Microsoft', Country = 'USA')
        };
        // Exercise email handling independently of any org-level blocking duplicate rules.
        LeadRoutingService.assignLeads(incoming);
        Assert.areEqual('Duplicate', incoming[0].Routing_Status__c);
        Assert.areEqual('Matched', incoming[1].Routing_Status__c);
        Assert.areEqual('Duplicate', incoming[2].Routing_Status__c);
        Assert.areEqual('Matched', incoming[3].Routing_Status__c);
        Assert.areEqual('Matched', incoming[4].Routing_Status__c);
        Assert.areEqual(UserInfo.getUserId(), incoming[0].OwnerId);
        Assert.isNull([SELECT Last_Assigned__c FROM Routing_Rule__c LIMIT 1].Last_Assigned__c);
    }

    @IsTest
    static void rotatesAcrossBatchesAndKeepsCountriesIndependent() {
        User rep = new User(
            Alias = 'repb',
            Email = 'repb@example.com',
            Username = 'repb.' +
                UserInfo.getOrganizationId() +
                '.' +
                System.now().getTime() +
                '@example.com',
            LastName = 'Representative',
            TimeZoneSidKey = 'America/New_York',
            LocaleSidKey = 'en_US',
            EmailEncodingKey = 'UTF-8',
            LanguageLocaleKey = 'en_US',
            ProfileId = UserInfo.getProfileId()
        );
        System.runAs(new User(Id = UserInfo.getUserId())) {
            insert rep;
        }
        Routing_Rule__c first = rule('USA', rep.Id);
        Routing_Rule__c second = rule('USA', UserInfo.getUserId());
        second.Last_Assigned__c = System.now();
        insert new List<Routing_Rule__c>{ first, second, rule('UK', rep.Id) };
        List<Lead> batch = new List<Lead>{
            new Lead(Company = 'Google', Country = 'usa'),
            new Lead(Company = 'Barclays', Country = 'UK'),
            new Lead(Company = 'Oracle', Country = 'USA'),
            new Lead(Company = 'Apple', Country = 'USA')
        };
        LeadRoutingService.assignLeads(batch);
        Assert.areEqual(rep.Id, batch[0].OwnerId);
        Assert.areEqual(rep.Id, batch[1].OwnerId);
        Assert.areEqual(UserInfo.getUserId(), batch[2].OwnerId);
        Assert.areEqual(rep.Id, batch[3].OwnerId);
        Lead another = new Lead(Company = 'New', Country = 'USA');
        LeadRoutingService.assignLeads(new List<Lead>{ another });
        Assert.areEqual(UserInfo.getUserId(), another.OwnerId);
    }

    @IsTest
    static void retriesQueuedLeadWhenRuleBecomesActive() {
        Routing_Rule__c inactive = rule('UK', UserInfo.getUserId());
        inactive.Active__c = false;
        insert inactive;
        Lead prospect = new Lead(
            LastName = 'Sarah',
            Company = 'Barclays',
            Country = 'UK',
            Email = 'sarah@example.com'
        );
        insert prospect;
        Lead queued = [
            SELECT OwnerId, Routing_Status__c
            FROM Lead
            WHERE Id = :prospect.Id
        ];
        Assert.areEqual('Queued', queued.Routing_Status__c);
        Assert.areEqual(LeadRoutingService.defaultQueueId(), queued.OwnerId);

        inactive.Active__c = true;
        update inactive;
        Test.startTest();
        System.enqueueJob(new LeadRoutingJob(new Set<Id>{ prospect.Id }));
        Test.stopTest();
        Lead retried = [
            SELECT OwnerId, Routing_Status__c
            FROM Lead
            WHERE Id = :prospect.Id
        ];
        Assert.areEqual('Routed', retried.Routing_Status__c);
        Assert.areEqual(UserInfo.getUserId(), retried.OwnerId);
    }

    @IsTest
    static void insertsTwoHundredWithConstantQueriesAndWrites() {
        insert rule('USA', UserInfo.getUserId());
        List<Lead> batch = new List<Lead>();
        for (Integer i = 0; i < 200; i++) {
            batch.add(
                new Lead(
                    LastName = 'Contact ' + i,
                    Company = 'Company ' + i,
                    Email = 'contact' + i + '@example.com',
                    Country = 'USA'
                )
            );
        }
        Test.startTest();
        insert batch;
        Assert.isTrue(Limits.getQueries() <= 4);
        Assert.areEqual(2, Limits.getDmlStatements());
        Test.stopTest();
        Id rep = UserInfo.getUserId();
        Assert.areEqual(
            200,
            [
                SELECT COUNT()
                FROM Lead
                WHERE Routing_Status__c = 'Routed' AND OwnerId = :rep
            ]
        );
    }
}
