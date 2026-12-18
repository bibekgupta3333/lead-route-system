# LeadRoute

LeadRoute accepts inquiries through an Express 5 API or directly in Salesforce. PostgreSQL buffers API submissions. A TypeScript worker delivers them to Salesforce, where one Apex trigger owns account matching, rotation and queue fallback. A Lightning dashboard shows the results.

[![Watch the LeadRoute walkthrough on YouTube](https://img.youtube.com/vi/cbxRQPeecLY/maxresdefault.jpg)](https://youtu.be/cbxRQPeecLY)

▶ **[Watch the walkthrough on YouTube](https://youtu.be/cbxRQPeecLY)** to see how Salesforce assigns leads,
flags duplicate emails and queues unmatched inquiries. Then follow a website submission from Express to the Apex trigger.

## Dashboard

Select a count to filter the assignments, then select a lead's name to open its Salesforce record. These screenshots use the [five demo leads](docs/guides/salesforce.md). The owner's name is masked as **Demo Rep**.

![LeadRoute dashboard showing five leads, including three assigned, one duplicate and one queued](docs/screenshots/dashboard.png)

<details>
<summary>Review a duplicate email</summary>

James and John both work at Microsoft. James appears under **Duplicates** because he used John's email address. He still has an owner.

![Duplicates filter showing James at Microsoft assigned to Demo Rep](docs/screenshots/duplicate-review.png)

</details>

<details>
<summary>Find a queued lead on mobile</summary>

Alex has no matching account or country rule. Select **Queued** to find the inquiry in Default Sales.

<img src="docs/screenshots/mobile-queue.png" width="358" alt="Mobile dashboard showing Alex in the Default Sales queue">

</details>

## Repository map

| Directory                          | Responsibility                                              |
| ---------------------------------- | ----------------------------------------------------------- |
| [apps/api](apps/api)               | Express routes, authentication and job receipts             |
| [apps/worker](apps/worker)         | Delivery, retries and the Salesforce REST client            |
| [apps/salesforce](apps/salesforce) | Apex, metadata, Lightning dashboard and demo scripts        |
| [packages/intake](packages/intake) | Shared schemas, PostgreSQL store and migrations             |
| [tests](tests)                     | Integration tests and isolated load benchmark               |
| [infra/docker](infra/docker)       | Container build stages shared by both Node processes        |
| [scripts](scripts)                 | Local environment setup                                     |
| [docs](docs)                       | Architecture, decisions, operating guides and project notes |

## Start locally

Use Node 24.18, Java 17 and Docker Compose v2. Run commands from the repository root.

```sh
npm ci
npm run setup
docker compose up --build --wait api
curl -fsS http://127.0.0.1:3100/ready
```

Setup preserves existing secrets in `.env`. The API accepts jobs immediately. Delivery waits for Salesforce credentials. Follow the [Salesforce lab](docs/guides/salesforce.md) to deploy the CRM app and the [intake guide](docs/guides/intake.md) to submit a request and enable the worker.

## Develop and verify

| Command                                  | Scope                                                         |
| ---------------------------------------- | ------------------------------------------------------------- |
| `npm run build`                          | Build the shared package, Node services, tests and dashboard  |
| `npm run build -w @leadroute/api`        | Build the API and its shared dependency                       |
| `npm run check`                          | Build, test, check formatting and convert Salesforce metadata |
| `docker compose run --build --rm verify` | Run service tests with PostgreSQL                             |
| `npm run bench`                          | Exercise 10,000 synthetic submissions in an isolated schema   |

Use [Repository Guidelines](AGENTS.md) for contribution rules. See the [documentation index](docs/README.md) and [changelog](CHANGELOG.md) for design and release details.
