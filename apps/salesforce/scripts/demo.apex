// Run once in a fresh Developer Edition org as an admin with a sales license.
// Use the running user so this also works with a single available sales seat.
Set<String> names = new Set<String>{ 'LR Demo United States', 'LR Demo United Kingdom' };
Assert.areEqual(
    0,
    [SELECT COUNT() FROM Routing_Rule__c WHERE Name IN :names],
    'Demo rules already exist. Use a fresh org to replay the example.'
);

insert new Account(Name = 'Microsoft');
List<Routing_Rule__c> rules = new List<Routing_Rule__c>();
for (String country : new List<String>{ 'United States', 'United Kingdom' }) {
    rules.add(
        new Routing_Rule__c(
            Name = 'LR Demo ' + country,
            Country__c = country,
            Representative__c = UserInfo.getUserId(),
            Active__c = true
        )
    );
}
insert rules;

List<Lead> leads = new List<Lead>{
    new Lead(
        LastName = 'John',
        Company = 'Microsoft',
        Country = 'United States',
        Email = 'john@example.invalid'
    ),
    new Lead(
        LastName = 'David',
        Company = 'Google',
        Country = 'United States',
        Email = 'david@example.invalid'
    ),
    new Lead(
        LastName = 'Sarah',
        Company = 'Barclays',
        Country = 'United Kingdom',
        Email = 'sarah@example.invalid'
    ),
    new Lead(
        LastName = 'James',
        Company = 'Microsoft',
        Country = 'United States',
        Email = 'john@example.invalid'
    ),
    new Lead(LastName = 'Alex', Company = 'Unmapped Demo', Country = 'Canada')
};
insert leads;
System.debug([SELECT Company, Owner.Name, Routing_Status__c FROM Lead WHERE Id IN :leads]);
