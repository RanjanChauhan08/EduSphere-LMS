# API Reference (Assessment 13)

Base URL: `/api/v1`. All responses use one error envelope:
`{ "error": { "code": "STRING_CODE", "message": "safe message" }, "requestId": "uuid" }`.
Lists are paginated: `{ "data": [...], "page": 1, "pageSize": 20, "total": 42 }`.

## Auth
- `POST /auth/register` — `{ email, password, fullName, role? }` → `201 { user, token }`. `role` is restricted to non-admin values; administrator accounts are never self-assignable.
- `POST /auth/login` — `{ email, password }` → `200 { user, token }` or `401 INVALID_CREDENTIALS`.

## Courses
- `GET /courses` — public, published courses, paginated.
- `GET /courses/:id` — course detail with nested topics/lessons.
- `POST /courses` — *author/admin only*. `{ title, slug, description?, priceCents? }`.
- `POST /courses/:id/topics` — *owning author/admin only*. `{ title, position }`.

## Enrollments
- `POST /enrollments` — *authenticated learner*. `{ courseId }` → `409 ALREADY_ENROLLED` on duplicate.
- `GET /enrollments/me` — the caller's own enrollments.

## Progress
- `POST /progress/:enrollmentId/lessons/:lessonId/complete` — `423 PREREQUISITE_INCOMPLETE` if a prerequisite lesson isn't done yet.
- `GET /progress/:enrollmentId` — progress rows for that enrollment.

## Assessments & Attempts
- `POST /assessments` — *author/instructor/admin*. `{ topicId, title, maxAttempts, passScore, deadline?, questions }`.
- `PUT /assessments/:id/questions` — creates a new version; does not alter graded history.
- `GET /assessments/:id` — learner-safe view (no `correct_option_id`).
- `POST /attempts` — `{ enrollmentId, assessmentId }` → `409 ATTEMPT_LIMIT_EXCEEDED` once `max_attempts` reached.
- `POST /attempts/:id/submit` — header `Idempotency-Key` recommended. `{ answers }` → `{ score, passed, ... }`, graded via the analytics service.

## Submissions & Grading
- `POST /submissions` — `{ assignmentId, enrollmentId, fileUrl?, textContent? }` → `409 DUPLICATE_SUBMISSION` on resubmit.
- `POST /submissions/:id/grade` — *assessor/instructor/admin*. `{ scores: [{criterion, points, feedback?}] }`.

## Certificates
- `POST /certificates/issue/:enrollmentId` — recomputes eligibility server-side; `423 INCOMPLETE` / `423 ASSESSMENTS_INCOMPLETE` if not yet eligible; idempotent if already issued.
- `GET /certificates/:enrollmentId`.

## Notifications
- `GET /notifications`, `POST /notifications/:id/read`.

## Health
- `GET /healthz` — liveness. `GET /readyz` — readiness (checks DB connectivity).

### Example
```
curl -X POST http://localhost:4000/api/v1/attempts/ATT_ID/submit \
  -H "Authorization: Bearer $TOKEN" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Content-Type: application/json" \
  -d '{"answers": {"q1": "a"}}'
```
