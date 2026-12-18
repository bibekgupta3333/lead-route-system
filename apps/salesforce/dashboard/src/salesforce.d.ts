declare module 'lwc' {
  export class LightningElement {}
}
declare module 'lightning/navigation' {
  interface PageReference {
    type: string;
    attributes: Record<string, string>;
    state?: Record<string, string>;
  }
  export function NavigationMixin(base: typeof import('lwc').LightningElement): new () => {
    [NavigationMixin.Navigate](page: PageReference): void;
    [NavigationMixin.GenerateUrl](page: PageReference): Promise<string>;
  };
  export namespace NavigationMixin {
    const Navigate: unique symbol;
    const GenerateUrl: unique symbol;
  }
}
declare module '@salesforce/apex/LeadRoutingController.getDashboard' {
  export default function getDashboard(): Promise<import('./dashboardModel').Snapshot>;
}
declare module '@salesforce/apex/LeadRoutingController.getPage' {
  export default function getPage(params: {
    filter: string;
    cursor: string | null;
  }): Promise<import('./dashboardModel').Page>;
}
