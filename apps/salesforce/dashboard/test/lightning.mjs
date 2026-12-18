// Stand-ins for the Salesforce runtime. Each test resets its own Apex responses.
export class LightningElement {}

export const NavigationMixin = Object.assign(
  (Base) =>
    class extends Base {
      destinations = [];
      [NavigationMixin.Navigate](reference) {
        this.destinations.push(reference);
      }
      async [NavigationMixin.GenerateUrl](reference) {
        return '/lightning/r/' + reference.attributes.recordId + '/view';
      }
    },
  { Navigate: Symbol('Navigate'), GenerateUrl: Symbol('GenerateUrl') },
);

export const apex = {};
export const getDashboard = () => apex.getDashboard();
export const getPage = (params) => apex.getPage(params);
