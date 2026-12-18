declare module 'lwc' {
  export class LightningElement {}
}

declare module '@salesforce/apex/LeadRoutingController.getDashboard' {
  export default function getDashboard(): Promise<import('./dashboardModel').Snapshot>;
}
