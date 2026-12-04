# Deployment Guide (Assessment 14)

## Topology
- `web` (Next.js) and `api` (Express) are deployed behind the Nginx reverse
  proxy in `infra/nginx.conf`, which terminates HTTPS.
- `analytics` (FastAPI) is reachable only from `api` and `web`'s server-side
  code — it is **not** exposed on the public proxy.
- `postgres` and `redis` run on a private network/VPC with no public ingress;
  only `api` and `worker` can reach them.
- Object storage (course videos/files, Assessment 08) sits behind the storage
  provider abstraction in `services/api/src/integrations/storageProvider.ts`,
  so swapping the mock for a real provider (S3, R2, etc.) touches one file.

## Steps (any container host — Docker Swarm, ECS, Fly.io, Render, a VM)
1. Provision Postgres (apply `db/migrations/*.sql`) and Redis.
2. Build and push the four images (`api`, `analytics`, `web`, `worker`) built
   by `docker-compose.yml` / CI.
3. Set environment variables from `.env.example` (real secrets, never
   committed) on each service.
4. Point DNS at the proxy; obtain a TLS certificate (Let's Encrypt or your
   host's managed TLS) and load `infra/nginx.conf`.
5. Run database backups on a schedule; periodically restore a backup into a
   scratch environment to validate it (a backup that was never restored is
   unverified — see the data-integrity non-functional requirement).
6. Enable structured log shipping and basic metrics/alerting (request rate,
   error rate, job queue depth, certificate-issuance rate) from `/healthz`
   and `/readyz` on each service.

## Rollback
Keep the previous image tag deployed alongside the new one behind the proxy
(blue/green or rolling), so a bad release can be reverted by repointing the
proxy rather than rebuilding.
