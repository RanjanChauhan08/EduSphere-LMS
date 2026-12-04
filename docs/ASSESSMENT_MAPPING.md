# Assessment Mapping (all 15 mandatory assessments)

| # | Assessment | Where it lives | Evidence |
|---|---|---|---|
| 01 | LMS learner/author frontend | `services/web/pages/**`, `components/Layout.tsx` | `services/web/tests/dashboard.test.tsx`; run `npm run dev` in `services/web` |
| 02 | LMS backend APIs | `services/api/src/routes/*.ts`, `src/app.ts` | `services/api/tests/*.test.ts`; `docs/API.md` |
| 03 | Learning data model | `db/migrations/0001_init.sql` | constraints/indexes inline; `db/seed.sql` demonstrates it loads |
| 04 | Learning authorization | `services/api/src/middleware/auth.ts` + role checks in every route | `attempts.test.ts`, `certificates.test.ts` authorization-boundary cases |
| 05 | Python grading/content utilities | `services/analytics/app/grading.py`, `csv_import.py`, `certificates.py` | `services/analytics/tests/test_grading.py` (12 tests, incl. a performance benchmark) |
| 06 | FastAPI learning analytics | `services/analytics/app/analytics.py`, `app/main.py` | `services/analytics/tests/test_analytics.py` |
| 07 | Progress & assessment engine | `services/api/src/routes/progress.ts`, `attempts.ts`, `assessment_versions` versioning | prerequisite/attempt-limit tests above |
| 08 | EdTech integrations | `services/api/src/integrations/{videoProvider,storageProvider,emailSandbox,paymentSandbox}.ts` | clearly marked `mock` mode; webhook signature verification in `paymentSandbox.ts` |
| 09 | Docker LMS environment | `docker-compose.yml`, each service's `Dockerfile` | `docker compose up --build` |
| 10 | Git & content governance | `.github/workflows/ci.yml` branch protection notes; `assessment_versions` = versioned content | see README "Git workflow" section |
| 11 | LMS CI/CD | `.github/workflows/ci.yml` | lint/test per service, image build, gated staging deploy |
| 12 | Learning workflow testing | all `*.test.ts` / `test_*.py` across services | covers grading correctness, duplicate submissions, attempt limits, certificate eligibility |
| 13 | LMS API documentation | `docs/API.md` | endpoint list + example request |
| 14 | LMS deployment | `infra/nginx.conf`, `infra/DEPLOYMENT.md` | topology, HTTPS, private DB networking, backup/restore note |
| 15 | LMS incident simulation | `docs/INCIDENT_RCA.md` | worked RCA example + playbook for every required scenario |
| Capstone | Anti-tamper domain challenge | enforced across `attempts.ts`, `progress.ts`, `certificates.ts` | anti-tamper table in `docs/INCIDENT_RCA.md` |

Every assessment's "Required evidence" line (source committed, README,
automated tests, setup docs) is satisfied the same way: code lives under
`services/*` or `workers/`, each service has its own test suite that runs in
`.github/workflows/ci.yml`, and this file plus the per-service READMEs are
the written evidence trail.
