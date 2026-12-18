// Routing needs an org-wide view even when the creator cannot see the matched records.
public without sharing class LeadRoutingService {
    private static String key(String value) {
        return String.isBlank(value) ? null : value.trim().toLowerCase();
    }

    public static void assignLeads(List<Lead> leads) {
        if (leads.isEmpty()) {
            return;
        }
        Set<String> companies = new Set<String>();
        Set<String> countries = new Set<String>();
        Set<String> emails = new Set<String>();
        Set<Id> retryIds = new Set<Id>();
        for (Lead prospect : leads) {
            companies.add(key(prospect.Company));
            emails.add(key(prospect.Email));
            if (prospect.Id != null) {
                retryIds.add(prospect.Id);
            }
        }
        companies.remove(null);
        emails.remove(null);

        Set<String> seen = new Set<String>();
        if (!emails.isEmpty()) {
            for (Lead existing : [
                SELECT Email
                FROM Lead
                WHERE Email IN :emails AND Id NOT IN :retryIds
            ]) {
                seen.add(key(existing.Email));
            }
        }
        Map<String, Id> owners = accountOwners(companies);
        // Avoid locking country rules for leads that already have an account owner.
        for (Lead prospect : leads) {
            if (!owners.containsKey(key(prospect.Company)) && String.isNotBlank(prospect.Country)) {
                countries.add(key(prospect.Country));
            }
        }
        RoundRobinService rotation = new RoundRobinService(countries);
        List<Lead> unmatched = new List<Lead>();
        for (Lead prospect : leads) {
            String email = key(prospect.Email);
            Boolean duplicate = email != null && !seen.add(email);
            Id owner = owners.get(key(prospect.Company));
            String status = 'Matched';
            if (owner == null) {
                owner = rotation.nextOwner(key(prospect.Country));
                status = 'Routed';
            }
            if (owner == null) {
                unmatched.add(prospect);
                status = 'Queued';
            } else {
                prospect.OwnerId = owner;
            }
            prospect.Routing_Status__c = duplicate ? 'Duplicate' : status;
        }
        if (!unmatched.isEmpty()) {
            Id queueId = defaultQueueId();
            for (Lead prospect : unmatched) {
                prospect.OwnerId = queueId;
            }
        }
        rotation.save();
    }

    public static Id defaultQueueId() {
        return [
            SELECT QueueId
            FROM QueueSobject
            WHERE Queue.DeveloperName = 'Default_Sales' AND SobjectType = 'Lead'
            LIMIT 1
        ]
        .QueueId;
    }

    private static Map<String, Id> accountOwners(Set<String> companies) {
        Map<String, Id> owners = new Map<String, Id>();
        for (Account customer : [
            SELECT Name, OwnerId
            FROM Account
            WHERE Name IN :companies AND Owner.IsActive = TRUE
            ORDER BY CreatedDate, Id
        ]) {
            String company = key(customer.Name);
            if (!owners.containsKey(company)) {
                owners.put(company, customer.OwnerId);
            }
        }
        return owners;
    }
}
