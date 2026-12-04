# Incident Simulation & RCA (Assessment 15 + Domain-Specific Capstone Challenge)

This document satisfies the "investigate a controlled failure, find root
cause, fix it, add a regression test" requirement. It also directly answers
the capstone challenge: *a learner must not unlock lessons, exceed attempt
limits, alter grades, or issue a certificate by manipulating client state.*

## Incident 1 (worked example): Duplicate certificate from a double-click

**Symptom:** Support reports a learner has two certificate records for the
same course.

**Reproduction:** Click "Claim certificate" twice in quick succession (or
fire two concurrent `POST /certificates/issue/:enrollmentId` requests).

**Investigation:**
1. Check `audit_log` for `entity='certificate'` on the enrollment — two
   `issued` rows close together in time confirms a race, not user error.
2. Check `certificates` table — if the schema had no uniqueness constraint,
   two rows would exist; `grep` the migration for `certificates` confirms
   whether `UNIQUE(enrollment_id)` is present.

**Root cause:** Without `UNIQUE(enrollment_id)` on `certificates` *and* a row
lock on the enrollment during the eligibility check, two near-simultaneous
requests can both read "not yet issued," both pass the eligibility check, and
both insert.

**Fix (already applied in this codebase — see `db/migrations/0001_init.sql`
and `services/api/src/routes/certificates.ts`):**
- `UNIQUE(enrollment_id)` on `certificates` makes a second row a constraint
  violation, not a possibility.
- `SELECT ... FOR UPDATE` on the enrollment row inside the same transaction
  serializes concurrent issuance attempts; the second request sees the
  first's already-inserted certificate and returns it instead of inserting.

**Regression test:** `services/api/tests/certificates.test.ts` — "is
idempotent — re-requesting an already-issued certificate returns the same
one."

**Prevention:** Any new "claim once" action added to this codebase should
follow the same pattern: a DB uniqueness constraint as the structural
guarantee, plus a row lock to avoid two requests both believing they're first.

## Incident playbook for the other required scenarios
Use this same four-step method (reproduce → inspect logs/data → fix → add a
regression test) for each:

- **Incorrect grades:** Reproduce by submitting a known answer set; compare
  the API's `score` to a hand-computed expected score. Inspect `attempts.answers`
  and the `assessment_versions.questions` actually used (not the current
  version, if the assessment was edited since). Check `grading.py`'s
  `grade_mcq` against the exact question/answer pair in a unit test.
- **Duplicated attempts:** Reproduce with two parallel `POST /attempts`
  calls at the attempt limit boundary. Confirm the `UNIQUE(enrollment_id,
  assessment_version_id, attempt_no)` constraint and the `FOR UPDATE` lock in
  `attempts.ts` reject the second (see `attempts.test.ts`).
- **Progress desynchronization:** Reproduce by completing a lesson, then
  replaying the same completion request. Confirm `lesson_progress`'s
  `UNIQUE(enrollment_id, lesson_id)` + `ON CONFLICT DO UPDATE` makes replays
  a no-op rather than creating duplicate rows.
- **Broken video access:** Reproduce by requesting a lesson's video URL for
  an unenrolled learner. Confirm `videoProvider.ts`'s mock boundary and that
  the lesson route (not shown to the client) still requires an active
  enrollment check before resolving a playback URL.
- **Incorrect certificate issuance:** Reproduce by calling
  `/certificates/issue/:enrollmentId` for an enrollment with an unpassed
  assessment. Confirm `ASSESSMENTS_INCOMPLETE` / `INCOMPLETE` is returned
  (see `certificates.test.ts`) and that eligibility is recomputed from
  `attempts`/`lesson_progress`, never trusted from client input.

## Anti-tamper summary (capstone challenge)
| Attack attempted from the client | Where it's actually enforced |
|---|---|
| Hide "locked" styling, call the lesson-complete endpoint directly | `progress.ts` re-checks prerequisites server-side regardless of what the UI shows |
| Keep calling `POST /attempts` past the limit | `attempts.ts` counts existing attempts under a row lock + a DB `UNIQUE` constraint |
| POST a fabricated `score`/`passed` in the submit body | `attempts.ts` ignores any client-supplied score; it only persists what `analytics`'s `grade_mcq` returns |
| POST directly to `/certificates/issue/:id` before finishing the course | Eligibility is recomputed from `lesson_progress`/`attempts` every time, never read from a client flag |
