# LeadRoute dashboard

Open **App Launcher → LeadRoute Dashboard**. Select **Queued** to find inquiries waiting for a representative. Open a lead by name to inspect its owner and contact details in Salesforce. The examples below use the five records in the [routing lab](salesforce.md).

## Desktop wireframe

```text
LeadRoute                                               [Refresh] [+ New Lead]
Lead assignments

[Total leads  5]    [Assigned  3]    [Duplicates  1]    [Queued  1]

[Queued  v]                                                        Open Leads

Lead     Company          Country     Owner           Status     Created
Alex     Unmapped Demo    Canada      Default Sales   Queued     Dec 18

                                                     [Previous]  1  [Next]
```

## Narrow wireframe

```text
LeadRoute                  [Refresh]
Lead assignments          [New Lead]

[Total leads  5]    [Assigned   3]
[Duplicates   1]    [Queued     1]

[Queued  v]               Open Leads
------------------------------------
Alex                        Queued
Unmapped Demo               Canada
Owner                 Default Sales
Created                     Dec 18
------------------------------------
[Previous]          1         [Next]
```

## Follow a lead

- **Queued** shows Alex. Default Sales holds the lead because Canada has no matching rule.
- **Assigned** combines two outcomes. Choose **Matched** to see John, who belongs to the Microsoft account owner. Choose **Routed** to see David and Sarah, whose countries selected their representatives.
- **Duplicates** shows James. His email matches John's. Open the lead by name because both inquiries list Microsoft. A duplicate can still have an owner.
- **Total leads** clears the filter. Results show up to 20 records per page, newest first. Use **Next** and **Previous** for older and newer records.

## Navigation checks

Verify that selecting a metric and choosing the corresponding filter return the same leads. Check that each lead link opens the right record, including the two Microsoft inquiries. **Open Leads** opens Salesforce's native lead list. **New Lead** opens the Salesforce creation form for authorized users. After saving, return and select **Refresh**.

User names link to Salesforce user records. Queue names and company names remain text because they do not identify a user or a linked account.

Check keyboard focus, visible status labels and long names on a narrow screen. Verify that empty results give a way to clear the filter and a failed load offers a retry.
