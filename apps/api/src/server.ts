import { randomUUID } from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import { createApp } from './app.js';
import { store, pool, log } from '@leadroute/intake/runtime';

const apiKey = z.string().min(32).regex(/^\S+$/).parse(process.env.INTAKE_API_KEY);
const port = z.coerce.number().int().min(1).max(65535).default(3000).parse(process.env.PORT);
const app = express().disable('x-powered-by');
app.use((req, res, next) => {
  const requestId = randomUUID();
  res.set('X-Request-Id', requestId);
  const start = performance.now();
  res.on('finish', () => {
    if (res.statusCode >= 400)
      log.warn(
        {
          requestId,
          status: res.statusCode,
          method: req.method,
          ms: Math.round(performance.now() - start),
        },
        'Request failed',
      );
  });
  next();
});
app.use(createApp({ store, apiKey }));
const server = app.listen(port, () => log.info({ port }, 'Intake listening'));
server.requestTimeout = 15000;
server.headersTimeout = 10000;
function stop() {
  server.close(() => void pool.end());
}
process.once('SIGTERM', stop);
process.once('SIGINT', stop);
