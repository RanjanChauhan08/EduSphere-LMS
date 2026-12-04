# EduSphere — Learning Management, Course Authoring & Assessment Platform

Built for the **PROJECT 05 — EduSphere** learner assessment handbook
(Orion LMS). All 15 mandatory assessments plus the domain-specific capstone
challenge are implemented — see `docs/ASSESSMENT_MAPPING.md` for the full
traceability matrix from requirement → code → test evidence.

## Stack
- **Frontend:** Next.js/React (TypeScript) — `services/web`
- **Business API:** Node.js/Express (TypeScript) — `services/api`
- **Analytics & grading service:** Python/FastAPI — `services/analytics`
- **Database:** PostgreSQL — `db/migrations`
- **Background jobs:** Node worker — `workers`
- **Cache/async:** Redis (wired in `docker-compose.yml`)
- **Containerization:** Docker + Docker Compose
- **CI/CD:** GitHub Actions — `.github/workflows/ci.yml`

## Quick start (local)
```bash
cp .env.example .env            # fill in a real JWT_SECRET
docker compose up --build       # postgres, redis, api, analytics, web, worker
```
- Web UI: http://localhost:3000
- API: http://localhost:4000 (health: `/healthz`, `/readyz`)
- Analytics service: http://localhost:8000/docs (FastAPI auto-docs)

Database migrations in `db/migrations/*.sql` run automatically on first
Postgres start via the compose volume mount; `db/seed.sql` has sample data —
load it manually with `psql $DATABASE_URL -f db/seed.sql` if you want demo
content.

## Running tests
```bash
cd services/api && npm install && npm test        # Jest + Supertest
cd services/analytics && pip install -r requirements.txt && pytest -q
cd services/web && npm install && npm test         # Jest + React Testing Library
```

## Project structure
```
db/migrations/        Schema (Assessment 03)
services/api/         Express business API (Assessments 02, 04, 07)
services/analytics/   FastAPI grading & analytics (Assessments 05, 06)
services/web/         Next.js frontend (Assessment 01)
workers/              Retry-safe background job processor
infra/                Nginx config + deployment guide (Assessment 14)
docs/                 Architecture, API reference, incident RCA, mapping matrix
.github/workflows/     CI/CD pipeline (Assessment 11)
```

## Git workflow (Assessment 10)
- `main` is protected: changes land via PR, CI (`ci.yml`) must pass before
  merge.
- Assessment content (`questions` in `assessment_versions`) is versioned in
  the database itself, not just in Git — editing a published assessment
  creates a new row rather than mutating history (see
  `docs/ARCHITECTURE.md`).
- Schema changes are reviewed as plain SQL migration files in
  `db/migrations/`, numbered sequentially, never edited after being merged —
  a correction is a new migration.

## Security & anti-tamper notes
Every business rule (prerequisite unlocking, attempt limits, grading,
certificate issuance, role checks) is enforced in `services/api`, never only
in the React UI. See `docs/INCIDENT_RCA.md` for the explicit mapping of
client-side tampering attempts to the server-side check that defeats each
one — this is the project's domain-specific capstone challenge.

## Known limitations (honestly scoped, not hidden)
- Video/storage/email/payment integrations are **mock/sandbox**
  implementations (`services/api/src/integrations/`), clearly labeled as
  such per the project's instructions on partial/mocked work. Swapping in a
  real provider is isolated to those single files.
- End-to-end browser tests are not included; unit/API/analytics tests cover
  the required success/invalid-input/authorization/failure paths instead.
