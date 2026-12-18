# Technology stack

| Layer           | Choice                                                                               | Where to start                 |
| --------------- | ------------------------------------------------------------------------------------ | ------------------------------ |
| Runtime         | Salesforce Developer Edition, metadata API 64.0                                      | sfdx-project.json              |
| Events and jobs | Apex trigger and Queueable Apex                                                      | LeadTrigger and LeadRoutingJob |
| Storage         | Salesforce objects, SOQL and bulk DML                                                | force-app/main/default/objects |
| UI              | Strict TypeScript 5, LWC templates and CSS                                           | packages/dashboard/src         |
| Local tools     | Node 24.18.x, npm workspaces, Java 17, VS Code, Salesforce CLI                       | package.json and .vscode       |
| Quality         | Apex tests, Node test runner, Prettier with Apex parser, LWC compiler, XML validator | npm run check                  |
| Automation      | GitHub Actions                                                                       | .github/workflows/check.yml    |

The lockfile pins tool versions. The [Salesforce TypeScript guide](https://developer.salesforce.com/docs/platform/lwc/guide/ts.html) explains the JavaScript compilation step. Local declarations describe only the Lightning imports used here. Review them when the controller response changes.
