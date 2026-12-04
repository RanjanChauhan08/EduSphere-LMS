# Architecture & Engineering Decisions

## Service boundaries and data ownership
| Service | Owns | Does not own |
|---|---|---|
| `web` (Next.js) | Presentation only: no business rules, no authoritative state. | Grades, certificates, authorization decisions. |
| `api` (Express) | **System of record for all business entities** — courses, enrollments, progress, attempts, submissions, certificates, auth. Owns PostgreSQL. | Raw scoring math, analytics aggregation (delegated to `analytics`). |
| `analytics` (FastAPI) | Deterministic grading functions (MCQ, rubric), CSV import, reporting aggregates. Stateless — reads/returns data it's given, keeps none of its own. | Never writes to PostgreSQL directly; `api` persists whatever `analytics` computes. |
| `worker` | Asynchronous, retry-safe side effects (notifications, certificate follow-ups) off the `background_jobs` queue. | Never issues a certificate itself — only follows up after `api` already issued one. |

No business data is duplicated across services: `analytics` is handed the
rows it needs per-request and returns an answer; it never keeps its own copy
of enrollments or scores, so there is exactly one place (`api`'s Postgres)
that disagreement could ever originate from.

## Why a separate FastAPI service at all
Grading and analytics are pure, CPU-bound, and have a different change
cadence from the business CRUD surface (adding a new at-risk rule doesn't
need an Express deploy). Splitting them out also means the questions' correct
answers never have to pass back to a context that logs raw request bodies by
default — it's a narrower blast radius if that service is ever compromised.

## Concurrency & data integrity decisions
- **Attempt creation** takes a row lock on the enrollment (`FOR UPDATE`)
  before counting existing attempts, so two simultaneous "start attempt"
  requests cannot both read `count = max_attempts - 1` and both insert —
  the `UNIQUE(enrollment_id, assessment_version_id, attempt_no)` constraint
  is the final backstop even if the lock were somehow bypassed.
- **Submission** is keyed by an `Idempotency-Key` header; a retried submit
  with the same key on an already-graded attempt returns the original result
  instead of re-grading or erroring.
- **Certificate issuance** is recomputed from source data (lesson completion
  + passed assessments) on every request rather than trusted from a flag, and
  `UNIQUE(enrollment_id)` on `certificates` makes double-issuance structurally
  impossible, not just "unlikely."
- **Assessment edits** never mutate a graded version in place — a new
  `assessment_versions` row is created and `is_current` flips, so historical
  attempts stay correctly attributed to the version a learner actually took.

## Trade-offs considered
- **Polling worker vs. a message broker (SQS/RabbitMQ):** a polling worker
  over `background_jobs` was chosen for this project's scope — no extra
  infrastructure, and `FOR UPDATE SKIP LOCKED` gives safe concurrent
  consumption. A real production LMS at higher job volume would likely move
  to a broker for lower latency and back-pressure handling; the job-table
  schema would translate directly.
- **JWT vs. server-side sessions:** JWT keeps `api` stateless and horizontally
  scalable without a session store; the trade-off is that a revoked token
  stays valid until expiry (mitigated with a short 8h TTL).
