import { LightningElement } from 'lwc';
import { NavigationMixin, type PageReference } from 'lightning/navigation';
import getDashboard from '@salesforce/apex/LeadRoutingController.getDashboard';
import getPage from '@salesforce/apex/LeadRoutingController.getPage';
import { assignmentRow, type Snapshot, type Page } from './dashboardModel';

const record = (objectApiName: string, recordId: string): PageReference => ({
  type: 'standard__recordPage',
  attributes: { objectApiName, recordId, actionName: 'view' },
});
const leads = (actionName: string): PageReference => ({
  type: 'standard__objectPage',
  attributes: { objectApiName: 'Lead', actionName },
});
type Row = ReturnType<typeof assignmentRow> & { href?: string; ownerHref?: string };
const element = (event: Event) => event.currentTarget as HTMLElement;

export default class LeadDashboard extends NavigationMixin(LightningElement) {
  loading = false;
  failed = false;
  private retryRequest?: { filter: string; history: (string | null)[]; refresh: boolean };
  snapshot?: Snapshot;
  rows: Row[] = [];
  filter = 'All';
  history: (string | null)[] = [null];
  cursor?: string | null;
  listUrl?: string;
  updated?: Date;
  connectedCallback() {
    void this.refresh();
    void this.url(leads('list')).then((url) => {
      this.listUrl = url;
    });
  }
  get canCreate() {
    return this.snapshot?.canCreate === true;
  }
  get metrics() {
    const s = this.snapshot;
    if (!s) return [];
    return [
      {
        key: 'All',
        label: 'Total leads',
        count: s.total,
        hint: 'All visible leads',
        icon: 'utility:people',
        tone: 'blue',
      },
      {
        key: 'Assigned',
        label: 'Assigned',
        count: s.assigned,
        hint: s.matched + ' matched · ' + s.routed + ' routed',
        icon: 'utility:success',
        tone: 'green',
      },
      {
        key: 'Duplicate',
        label: 'Duplicates',
        count: s.duplicates,
        hint: 'Repeated email',
        icon: 'utility:copy',
        tone: 'amber',
      },
      {
        key: 'Queued',
        label: 'Queued',
        count: s.queued,
        hint: 'Awaiting assignment',
        icon: 'utility:clock',
        tone: 'violet',
      },
    ].map((m) => ({
      ...m,
      selected: String(m.key === this.filter),
      styleClass: 'metric ' + m.tone,
    }));
  }
  get pageNumber() {
    return this.history.length;
  }
  get previousDisabled() {
    return this.loading || this.pageNumber === 1;
  }
  get nextDisabled() {
    return this.loading || !this.cursor;
  }
  get filtered() {
    return this.filter !== 'All';
  }
  get options() {
    return ['All', 'Assigned', 'Matched', 'Routed', 'Duplicate', 'Queued'].map((value) => ({
      value,
      label: value === 'All' ? 'All statuses' : value,
    }));
  }
  get resultText() {
    return this.rows.length + ' ' + (this.rows.length === 1 ? 'lead' : 'leads') + ' on this page';
  }
  async url(page: PageReference) {
    try {
      return await this[NavigationMixin.GenerateUrl](page);
    } catch {
      return undefined;
    }
  }
  // Keep the current table, filter and cursor together until the next page succeeds.
  async load(filter: string, history: (string | null)[], refresh = false) {
    if (this.loading) return;
    this.loading = true;
    this.failed = false;
    this.retryRequest = undefined;
    try {
      const snapshot = refresh ? await getDashboard() : this.snapshot;
      if (!snapshot) return;
      const page: Page =
        refresh && filter === 'All'
          ? snapshot
          : await getPage({ filter, cursor: history.at(-1) ?? null });
      const urls = new Map<string, Promise<string | undefined>>();
      const resolve = (type: string, id: string) => {
        if (!urls.has(id)) urls.set(id, this.url(record(type, id)));
        return urls.get(id);
      };
      const rows = await Promise.all(
        page.recent.map(async (item) => {
          const row = assignmentRow(item);
          const [href, ownerHref] = await Promise.all([
            resolve('Lead', row.id),
            row.ownerId ? resolve('User', row.ownerId) : undefined,
          ]);
          return { ...row, href, ownerHref };
        }),
      );
      this.snapshot = snapshot;
      this.rows = rows;
      this.history = history;
      this.cursor = page.nextCursor;
      this.filter = filter;
      if (refresh) this.updated = new Date();
    } catch {
      this.retryRequest = { filter, history, refresh };
      this.failed = true;
    } finally {
      this.loading = false;
    }
  }
  retry() {
    const request = this.retryRequest;
    if (request) return this.load(request.filter, request.history, request.refresh);
  }
  refresh() {
    return this.load(this.filter, [null], true);
  }
  selectMetric(event: Event) {
    return this.load(element(event).dataset.filter ?? 'All', [null]);
  }
  changeFilter(event: CustomEvent<{ value: string }>) {
    const value = event.detail?.value ?? (event.currentTarget as HTMLSelectElement).value;
    return this.load(value, [null]);
  }
  clearFilter() {
    return this.load('All', [null]);
  }
  nextPage() {
    if (this.cursor) return this.load(this.filter, [...this.history, this.cursor]);
  }
  previousPage() {
    if (!this.previousDisabled) return this.load(this.filter, this.history.slice(0, -1));
  }
  navigate(page: PageReference, event?: MouseEvent) {
    if (event?.metaKey || event?.ctrlKey || event?.shiftKey || event?.altKey || event?.button === 1)
      return;
    event?.preventDefault?.();
    this[NavigationMixin.Navigate](page);
  }
  openLead(event: MouseEvent) {
    const id = element(event).dataset.id;
    if (id) this.navigate(record('Lead', id), event);
  }
  openOwner(event: MouseEvent) {
    const id = element(event).dataset.id;
    if (id?.startsWith('005')) this.navigate(record('User', id), event);
  }
  newLead() {
    if (this.canCreate) this.navigate(leads('new'));
  }
  allLeads(event?: MouseEvent) {
    this.navigate(leads('list'), event);
  }
}
