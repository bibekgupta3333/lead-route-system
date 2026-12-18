public with sharing class LeadRoutingController {
    private static final Integer PAGE_SIZE = 20;
    private static final Set<String> STATUSES = new Set<String>{
        'Matched',
        'Routed',
        'Duplicate',
        'Queued'
    };

    @AuraEnabled
    public static Map<String, Object> getDashboard() {
        Map<String, Object> snapshot = getPage('All', null);
        Integer total = 0;
        Map<String, Integer> counts = new Map<String, Integer>();
        for (String status : STATUSES) {
            counts.put(status, 0);
        }
        for (AggregateResult result : [
            SELECT Routing_Status__c, COUNT(Id) quantity
            FROM Lead
            WITH USER_MODE
            GROUP BY Routing_Status__c
        ]) {
            String status = (String) result.get('Routing_Status__c');
            Integer quantity = (Integer) result.get('quantity');
            total += quantity;
            if (STATUSES.contains(status)) {
                counts.put(status, quantity);
            }
        }
        snapshot.put('total', total);
        snapshot.put('canCreate', Schema.sObjectType.Lead.isCreateable());
        snapshot.put('matched', counts.get('Matched'));
        snapshot.put('routed', counts.get('Routed'));
        snapshot.put('assigned', counts.get('Matched') + counts.get('Routed'));
        snapshot.put('duplicates', counts.get('Duplicate'));
        snapshot.put('queued', counts.get('Queued'));
        return snapshot;
    }

    @AuraEnabled
    public static Map<String, Object> getPage(String filter, String cursor) {
        List<String> conditions = new List<String>();
        Map<String, Object> bindings = new Map<String, Object>{ 'rowLimit' => PAGE_SIZE + 1 };
        if (filter != 'All') {
            Set<String> selected;
            if (filter == 'Assigned') {
                selected = new Set<String>{ 'Matched', 'Routed' };
            } else if (STATUSES.contains(filter)) {
                selected = new Set<String>{ filter };
            } else {
                throw new AuraHandledException('Select a valid lead status.');
            }
            bindings.put('selected', selected);
            conditions.add('Routing_Status__c IN :selected');
        }

        // Id breaks ties when a bulk insert creates multiple leads at the same time.
        if (String.isNotBlank(cursor)) {
            try {
                List<String> parts = cursor.split(':');
                Id lastId = Id.valueOf(parts[1]);
                if (parts.size() != 2 || lastId.getSObjectType() != Lead.SObjectType) {
                    throw new AuraHandledException('Invalid lead cursor.');
                }
                bindings.put('lastId', lastId);
                bindings.put('lastCreated', Datetime.newInstance(Long.valueOf(parts[0])));
            } catch (Exception ex) {
                throw new AuraHandledException('Refresh the dashboard to restart this list.');
            }
            conditions.add(
                '(CreatedDate < :lastCreated OR (CreatedDate = :lastCreated AND Id < :lastId))'
            );
        }

        // Only fixed query fragments enter the statement. Bind all input in user mode.
        String statement =
            'SELECT Id, Name, Company, Country, CreatedDate, OwnerId, Routing_Status__c, ' +
            'TYPEOF Owner WHEN User THEN Name WHEN Group THEN Name END FROM Lead' +
            (conditions.isEmpty() ? '' : ' WHERE ' + String.join(conditions, ' AND ')) +
            ' ORDER BY CreatedDate DESC, Id DESC LIMIT :rowLimit';
        List<Lead> recent = Database.queryWithBinds(statement, bindings, AccessLevel.USER_MODE);
        String nextCursor;
        if (recent.size() > PAGE_SIZE) {
            recent.remove(PAGE_SIZE);
            Lead boundary = recent[PAGE_SIZE - 1];
            nextCursor = String.valueOf(boundary.CreatedDate.getTime()) + ':' + boundary.Id;
        }
        return new Map<String, Object>{ 'recent' => recent, 'nextCursor' => nextCursor };
    }
}
