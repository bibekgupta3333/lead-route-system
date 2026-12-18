public with sharing class LeadRoutingController {
    @AuraEnabled
    public static Map<String, Object> getDashboard() {
        Integer total = 0;
        Integer assigned = 0;
        Integer duplicates = 0;
        for (AggregateResult result : [
            SELECT Routing_Status__c, COUNT(Id) quantity
            FROM Lead
            WITH USER_MODE
            GROUP BY Routing_Status__c
        ]) {
            String status = (String) result.get('Routing_Status__c');
            Integer quantity = (Integer) result.get('quantity');
            total += quantity;
            if (status == 'Matched' || status == 'Routed') {
                assigned += quantity;
            } else if (status == 'Duplicate') {
                duplicates += quantity;
            }
        }

        List<Lead> recent = [
            SELECT
                Id,
                Company,
                OwnerId,
                Routing_Status__c,
                TYPEOF Owner
                    WHEN User THEN Name
                    WHEN Group THEN Name
                END
            FROM Lead
            WITH USER_MODE
            ORDER BY CreatedDate DESC, Id DESC
            LIMIT 20
        ];
        return new Map<String, Object>{
            'total' => total,
            'assigned' => assigned,
            'duplicates' => duplicates,
            'recent' => recent
        };
    }
}
