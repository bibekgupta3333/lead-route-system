import { LightningElement } from 'lwc';
import getDashboard from '@salesforce/apex/LeadRoutingController.getDashboard';
import { assignmentRow, type Snapshot } from './dashboardModel';

export default class LeadDashboard extends LightningElement {
  loading = false;
  failed = false;
  snapshot?: Snapshot;

  connectedCallback() {
    void this.refresh();
  }

  async refresh() {
    if (this.loading) return;
    this.loading = true;
    this.failed = false;
    try {
      this.snapshot = await getDashboard();
    } catch {
      this.failed = true;
    } finally {
      this.loading = false;
    }
  }

  get rows() {
    return this.snapshot?.recent.map(assignmentRow) ?? [];
  }
}
