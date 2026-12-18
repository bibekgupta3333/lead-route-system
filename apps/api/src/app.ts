import { createHash, timingSafeEqual } from 'node:crypto';
import express, { type ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import { z } from 'zod';
import { leadSchema, type Job, type Store } from '@leadroute/intake/contract';

type IntakeStore = Pick<Store, 'submit' | 'get' | 'ready'>;
const uuid = z.uuid().toLowerCase();
const digest = (value: string) => createHash('sha256').update(value).digest();

// Select public fields explicitly even when the store returns a wider database row.
function publicJob({ id, status, salesforceId }: Job): Job {
  return { id, status, salesforceId };
}

const handleError: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) return next(error);
  const type = error instanceof Error && 'type' in error ? error.type : undefined;
  switch (type) {
    case 'entity.too.large':
      return res.status(413).json({ error: 'payload_too_large' });
    case 'charset.unsupported':
    case 'encoding.unsupported':
      return res.status(415).json({ error: 'unsupported_media_type' });
    case 'entity.parse.failed':
    case 'request.size.invalid':
      return res.status(400).json({ error: 'invalid_json' });
    default:
      if (error instanceof URIError) return res.status(400).json({ error: 'invalid_path' });
      return res.status(500).json({ error: 'internal_error' });
  }
};

export function createApp({ store, apiKey }: { store: IntakeStore; apiKey: string }) {
  if (!apiKey.trim()) throw new Error('An API key is required');
  const expected = digest(apiKey);
  const app = express();
  app.use(helmet());
  app.get('/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/ready', async (_req, res) => {
    try {
      if (await store.ready()) return res.json({ status: 'ok' });
    } catch {
      // Do not expose database diagnostics in a public probe.
    }
    return res.status(503).json({ status: 'unavailable' });
  });

  app.use('/v1', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const token = /^Bearer +([^\s]+)$/i.exec(req.get('Authorization') ?? '')?.[1];
    if (!token || !timingSafeEqual(expected, digest(token))) {
      return res.set('WWW-Authenticate', 'Bearer').status(401).json({ error: 'unauthorized' });
    }
    next();
  });

  app.post(
    '/v1/leads',
    express.json({ strict: true, limit: '16kb', inflate: false }),
    async (req, res) => {
      if (!req.is('application/json'))
        return res.status(415).json({ error: 'unsupported_media_type' });
      const key = uuid.safeParse(req.get('Idempotency-Key'));
      if (!key.success) return res.status(400).json({ error: 'invalid_idempotency_key' });
      const lead = leadSchema.safeParse(req.body);
      if (!lead.success) return res.status(400).json({ error: 'invalid_lead' });
      const job = await store.submit(key.data, lead.data);
      if (!job) return res.status(409).json({ error: 'idempotency_conflict' });
      return res
        .location('/v1/leads/' + job.id)
        .status(202)
        .json(publicJob(job));
    },
  );

  app.get('/v1/leads/:id', async (req, res) => {
    const id = uuid.safeParse(req.params.id);
    const job = id.success ? await store.get(id.data) : null;
    if (!job) return res.status(404).json({ error: 'not_found' });
    return res.json(publicJob(job));
  });

  app.use((_req, res) => res.status(404).json({ error: 'not_found' }));
  app.use(handleError);
  return app;
}
