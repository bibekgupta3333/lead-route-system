// One instance per trigger batch. Serialize competing assignments for the same country.
public without sharing class RoundRobinService {
    private Map<String, List<Routing_Rule__c>> pools = new Map<String, List<Routing_Rule__c>>();
    private Map<Id, Routing_Rule__c> changed = new Map<Id, Routing_Rule__c>();

    public RoundRobinService(Set<String> countries) {
        if (countries.isEmpty()) {
            return;
        }
        for (Routing_Rule__c rule : [
            SELECT Country__c, Representative__c, Last_Assigned__c
            FROM Routing_Rule__c
            WHERE
                Country__c IN :countries
                AND Active__c = TRUE
                AND Representative__r.IsActive = TRUE
            FOR UPDATE
        ]) {
            String country = rule.Country__c.trim().toLowerCase();
            if (!pools.containsKey(country)) {
                pools.put(country, new List<Routing_Rule__c>());
            }
            pools.get(country).add(rule);
        }
    }

    public Id nextOwner(String country) {
        List<Routing_Rule__c> pool = pools.get(country);
        if (pool == null) {
            return null;
        }
        Routing_Rule__c chosen = pool[0];
        Datetime stamp = System.now();
        for (Routing_Rule__c candidate : pool) {
            if (comesFirst(candidate, chosen)) {
                chosen = candidate;
            }
            // Keep a strict logical ordering even for assignments in the same second.
            if (
                candidate.Last_Assigned__c != null &&
                candidate.Last_Assigned__c.addSeconds(1) > stamp
            ) {
                stamp = candidate.Last_Assigned__c.addSeconds(1);
            }
        }
        chosen.Last_Assigned__c = stamp;
        changed.put(chosen.Id, chosen);
        return chosen.Representative__c;
    }

    private Boolean comesFirst(Routing_Rule__c a, Routing_Rule__c b) {
        if (a.Last_Assigned__c == b.Last_Assigned__c) {
            return String.valueOf(a.Id).compareTo(String.valueOf(b.Id)) < 0;
        }
        return a.Last_Assigned__c == null ||
            (b.Last_Assigned__c != null &&
            a.Last_Assigned__c < b.Last_Assigned__c);
    }

    public void save() {
        if (!changed.isEmpty()) {
            update changed.values();
        }
    }
}
