// Exercise a full trigger batch without leaving test records behind.
Savepoint checkpoint = Database.setSavepoint();
try {
    String company = 'LR Smoke ' + EncodingUtil.convertToHex(Crypto.generateAesKey(128));
    insert new Account(Name = company);
    List<Lead> batch = new List<Lead>();
    for (Integer i = 0; i < 200; i++) {
        batch.add(new Lead(Company = company, LastName = 'Smoke ' + i));
    }
    Integer beforeQueries = Limits.getQueries();
    insert batch;
    System.debug('SOQL queries during insert: ' + (Limits.getQueries() - beforeQueries));
    Id expectedOwner = UserInfo.getUserId();
    Assert.areEqual(
        200,
        [
            SELECT COUNT()
            FROM Lead
            WHERE Id IN :batch AND Routing_Status__c = 'Matched' AND OwnerId = :expectedOwner
        ],
        'Expected 200 leads routed to the account owner'
    );
} finally {
    Database.rollback(checkpoint);
}
