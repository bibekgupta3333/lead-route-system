# Intake API and operations

Start the [Compose stack](../../README.md) first. One trusted website backend holds the shared API key. Keep that key out of browser bundles. The local API listens on loopback. PostgreSQL has no published port.

## Submit and inspect

Run from the repository root. This example creates a persistent job. Enabling the worker later sends it to Salesforce.

```sh
node --env-file=.env --input-type=module <<'JS'
import {randomUUID} from 'node:crypto'
const base = 'http://127.0.0.1:' + process.env.INTAKE_PORT
const authorization = 'Bearer ' + process.env.INTAKE_API_KEY
const key = randomUUID()
const send = () => fetch(base + '/v1/leads', {
  method: 'POST',
  headers: {authorization, 'Idempotency-Key': key, 'Content-Type':'application/json'},
  body: JSON.stringify({lastName:'Patel', company:'Example', country:'United States', email:'patel@example.com'})
})
const first = await send()
if (first.status !== 202) throw Error(await first.text())
console.log(await first.json(), await (await send()).json())
console.log(await (await fetch(base + first.headers.get('location'), {headers:{authorization}})).json())
JS
```

Both submissions return the same job ID. Save the UUID key before the first attempt and reuse it on network errors. Poll the Location URL with the same bearer credential and exponential backoff. A delivered receipt includes the Salesforce ID. A failed receipt indicates a rejected submission. Inspect worker logs before submitting a corrected inquiry with a new key.

| Endpoint          | Behavior                                       |
| ----------------- | ---------------------------------------------- |
| GET /health       | Public process liveness                        |
| GET /ready        | Database and table check, 503 on failure       |
| POST /v1/leads    | 202 after commit, 409 on conflicting key reuse |
| GET /v1/leads/:id | 200 with job status or 404                     |

Both protected endpoints require a bearer token. Supply a UUID Idempotency-Key on POST. All four fields are required. Last name, email and country allow 80 characters each, company allows 255. Unknown fields and malformed requests return 400. Missing credentials return 401. The API rejects bodies above 16 KiB with 413 and unsupported formats with 415.

## Enable Salesforce delivery

1. Deploy the metadata in the README. Assign `LeadRoute_Intake` to an integration user with API access, Lead create/read access, writable input fields and visibility after reassignment. Verify the user can read a previously assigned Lead by its intake ID.
2. Set `SF_INSTANCE_URL` to the HTTPS My Domain origin and `SF_ACCESS_TOKEN` to a valid token in the local .env. Review pending jobs before enabling the worker. Use a dedicated test org.
3. Run the commands below. The worker uses [Salesforce's assignment header](https://developer.salesforce.com/docs/platform/api-rest/guide/headers-autoassign.html) to keep active assignment rules from overriding the Apex owner.

```sh
docker compose --profile salesforce up --build -d worker
docker compose logs --tail 30 worker
docker compose exec db psql -U leadroute -c 'SELECT status, count(*), min(available_at) FROM lead_jobs GROUP BY status'
```

Verify account, country, queue and duplicate cases by comparing returned IDs with the [SOQL exercise](../architecture/database.md). Check the dashboard after refresh.

## Recovery

- After an access denial, the worker pauses. Correct permissions or replace the expired token, then run `docker compose --profile salesforce up -d --force-recreate worker`.
- Each claim expires after 60 seconds. The attempt number prevents a late acknowledgement from replacing a newer outcome. A network failure, timeout or quota failure leaves the payload pending with exponential backoff from 5 seconds to 5 minutes. Monitor overdue jobs and investigate repeated errors. Stop the worker if an outage persists.
- A duplicate external ID triggers a read-only lookup. Org validation failures and unresolved duplicate rejections are terminal. Terminal jobs discard the contact payload. Reconcile ambiguous failures by external ID before resubmission.
- Use `docker compose --profile salesforce down` to stop the stack while preserving its volume. Retain the generated database password.
