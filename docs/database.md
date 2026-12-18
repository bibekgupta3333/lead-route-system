# Salesforce data model

| Record          | Fields                                                           | Purpose                                  |
| --------------- | ---------------------------------------------------------------- | ---------------------------------------- |
| Lead            | Company, Email, Country, OwnerId, Routing_Status__c              | Incoming inquiry and latest outcome      |
| Account         | Name, OwnerId                                                    | Company match and preferred owner        |
| User            | Id, IsActive, Name                                               | Eligible representative and display name |
| Routing_Rule__c | Name, Country__c, Representative__c, Active__c, Last_Assigned__c | One rotation slot per country and user   |

Lead ownership points to a user or the Default Sales queue. Salesforce manages queue membership through Setup. No separate assignment history is stored.

Country and representative are required on each rule. Use consistent country text such as USA and UK. Country aliases are distinct. Enable each rule explicitly. Avoid duplicate country/user pairs because each row receives a turn. Last Assigned is a logical ordering value and can advance ahead of wall time.

## Inspect the demo in Developer Console

Run this SOQL query in Query Editor after each exercise.

```sql
SELECT Company, Country, Owner.Name, Routing_Status__c
FROM Lead
ORDER BY CreatedDate DESC, Id DESC
LIMIT 20
```
