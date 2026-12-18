# Capacity experiment

## Workload assumption

Assume 10,000 active visitors with one inquiry per visitor every ten minutes. That averages 16.7 writes per second. A tenfold burst needs roughly 167 writes per second. One status check per active visitor every five seconds adds 2,000 reads per second. Prefer polling only outstanding jobs with backoff and jitter.

## Reproduce the intake benchmark

```sh
npm run setup
docker compose run --build --rm verify node packages/api/dist/test/intake.bench.js
```

The benchmark starts Express on loopback in the test container. It uses 100 concurrent clients, generates 10,000 unique keys, checks every HTTP 202 and verifies 10,000 distinct receipts and database rows. It drops its isolated schema on completion. The worker never sees those submissions.

One local Docker run measured **5,004 submissions/s**, **29 ms p95** and **89 ms p99**. This short closed-loop run shares a process between client and API. It excludes TLS, network distance, status polling and Salesforce. It provides no evidence of 10,000 simultaneous connections or sustained delivery capacity.

## Deployment gates

1. Exercise a separate load generator against realistic ingress with 10,000 active sessions and mixed reads and writes for 30 minutes. Proposed targets are p95 under 250 ms, fewer than 0.1% server errors and zero duplicate receipts. Kill a worker mid-delivery and reconcile IDs.
2. Measure the org's API allowance and routing lock contention. At 16.7 writes/s, steady intake would consume about 1.44 million inserts daily. With two worker slots and an illustrative 250 ms Salesforce response, throughput is only eight deliveries/s. Queue growth is inevitable in that scenario. Confirm quotas, batch delivery or reduce admission before increasing concurrency.
3. Bound total connections across replicas. Each process defaults to ten database connections. Use a load balancer, per-client quotas, TLS, managed database failover, restricted database roles, secret rotation and a retention policy before public exposure. Compose is for local use.
4. Track accepted and delivered counts, overdue work, failures, storage growth and API quota remaining. Test restore and replay. Set an admission threshold from disk capacity and tolerated delivery delay. The current lab has no automatic backlog cutoff or multi-tenant isolation.
