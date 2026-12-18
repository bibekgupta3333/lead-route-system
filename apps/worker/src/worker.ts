import { setTimeout as wait } from 'node:timers/promises';
import { z } from 'zod';
import { Delivery } from './delivery.js';
import { SalesforceGateway } from './salesforce.js';
import { log, store, pool } from '@leadroute/intake/runtime';

const config = z
  .object({
    SF_INSTANCE_URL: z.string().min(1),
    SF_ACCESS_TOKEN: z.string().min(1),
    WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(16).default(2),
  })
  .parse(process.env);
const delivery = new Delivery(
  store,
  new SalesforceGateway(config.SF_INSTANCE_URL, config.SF_ACCESS_TOKEN),
);
let stopping = false;
let unauthorized = false;
process.once('SIGTERM', () => {
  stopping = true;
});
process.once('SIGINT', () => {
  stopping = true;
});
async function consume() {
  while (!stopping && !unauthorized) {
    try {
      const result = await delivery.runOne();
      if (!result) await wait(500);
      else if (result.state === 'delivered') log.info(result, 'Delivered');
      else {
        log.warn(result, 'Delivery unsuccessful');
        if (result.code === 401) {
          log.error(
            'Salesforce access denied. Rotate the token or fix permissions and recreate worker.',
          );
          unauthorized = true;
        }
        if (result.code && result.code >= 500) await wait(5000);
      }
    } catch {
      log.error('Processing interrupted, outstanding leases will expire');
      await wait(2000);
    }
  }
}
await Promise.all(Array.from({ length: config.WORKER_CONCURRENCY }, consume));
while (unauthorized && !stopping) await wait(1000);
await pool.end();
