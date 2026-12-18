import type { Store } from '@leadroute/intake/contract';
import { GatewayError, type SalesforceGateway } from './salesforce.js';

export class Delivery {
  constructor(
    private readonly store: Pick<Store, 'claim' | 'finish'>,
    private readonly gateway: Pick<SalesforceGateway, 'createLead'>,
  ) {}

  async runOne() {
    const job = await this.store.claim();
    if (!job) return null;
    const { id, input, attempt } = job;
    let salesforceId: string;
    try {
      salesforceId = await this.gateway.createLead(input, id);
    } catch (error) {
      if (!(error instanceof GatewayError)) throw error;
      // Preserve ambiguous writes across outages and expired sessions.
      const state = error.status === 409 || error.status === 422 ? 'failed' : 'pending';
      await this.store.finish(id, attempt, state);
      return { id, attempt, state, code: error.status };
    }
    // A failed acknowledgement leaves the lease recoverable with the same external ID.
    await this.store.finish(id, attempt, 'delivered', salesforceId);
    return { id, attempt, state: 'delivered' };
  }
}
