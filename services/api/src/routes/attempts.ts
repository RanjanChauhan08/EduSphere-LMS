import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { pool, withTransaction } from '../db';
import { requireAuth } from '../middleware/auth';
import { ApiError } from '../middleware/errorHandler';

export const attemptsRouter = Router();
const ANALYTICS_URL = process.env.ANALYTICS_URL || 'http://localhost:8000';

// Start an attempt. Server enforces: enrollment exists & belongs to caller,
// assessment belongs to that course, and attempt_no never exceeds max_attempts —
// all independent of whatever the client UI believes the attempt count is.
attemptsRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    const { enrollmentId, assessmentId } = req.body || {};
    if (!enrollmentId || !assessmentId) throw new ApiError(400, 'VALIDATION', 'enrollmentId and assessmentId are required');

    const result = await withTransaction(async (client) => {
      const enr = await client.query('SELECT learner_id FROM enrollments WHERE id = $1 FOR UPDATE', [enrollmentId]);
      if (enr.rowCount === 0) throw new ApiError(404, 'NOT_FOUND', 'Enrollment not found');
      if (enr.rows[0].learner_id !== req.user!.id) throw new ApiError(403, 'FORBIDDEN', 'Not your enrollment');

      const assessment = await client.query('SELECT * FROM assessments WHERE id = $1', [assessmentId]);
      if (assessment.rowCount === 0) throw new ApiError(404, 'NOT_FOUND', 'Assessment not found');
      if (assessment.rows[0].deadline && new Date(assessment.rows[0].deadline) < new Date()) {
        throw new ApiError(423, 'DEADLINE_PASSED', 'Assessment deadline has passed');
      }

      const version = await client.query(
        'SELECT * FROM assessment_versions WHERE assessment_id = $1 AND is_current = true',
        [assessmentId]
      );
      if (version.rowCount === 0) throw new ApiError(404, 'NOT_FOUND', 'No current assessment version');

      // Row lock on the enrollment prevents a double-submit race from creating
      // two attempts with the same attempt_no; the UNIQUE constraint is the
      // final backstop even under concurrent requests.
      const countRow = await client.query(
        'SELECT count(*)::int AS c FROM attempts WHERE enrollment_id = $1 AND assessment_version_id = $2',
        [enrollmentId, version.rows[0].id]
      );
      const nextAttemptNo = countRow.rows[0].c + 1;
      if (nextAttemptNo > assessment.rows[0].max_attempts) {
        throw new ApiError(409, 'ATTEMPT_LIMIT_EXCEEDED', 'Maximum attempts already used');
      }

      const inserted = await client.query(
        `INSERT INTO attempts (enrollment_id, assessment_version_id, attempt_no, status)
         VALUES ($1,$2,$3,'in_progress') RETURNING *`,
        [enrollmentId, version.rows[0].id, nextAttemptNo]
      );
      return inserted.rows[0];
    });
    res.status(201).json(result);
  } catch (err) { next(err); }
});

// Submit answers. Idempotency-Key header makes a retried/duplicated submit a
// no-op instead of double-grading. Grading itself is delegated to the Python
// analytics/grading service (deterministic MCQ scoring — see Assessment 05),
// then persisted here inside one transaction so score + certificate-eligibility
// re-check happen atomically.
attemptsRouter.post('/:id/submit', requireAuth, async (req, res, next) => {
  try {
    const idempotencyKey = (req.headers['idempotency-key'] as string) || uuidv4();
    const { answers } = req.body || {};
    if (!answers) throw new ApiError(400, 'VALIDATION', 'answers are required');

    const result = await withTransaction(async (client) => {
      const attempt = await client.query(
        `SELECT a.*, e.learner_id FROM attempts a
         JOIN enrollments e ON e.id = a.enrollment_id WHERE a.id = $1 FOR UPDATE`,
        [req.params.id]
      );
      if (attempt.rowCount === 0) throw new ApiError(404, 'NOT_FOUND', 'Attempt not found');
      const row = attempt.rows[0];
      if (row.learner_id !== req.user!.id) throw new ApiError(403, 'FORBIDDEN', 'Not your attempt');

      if (row.idempotency_key === idempotencyKey && row.status !== 'in_progress') {
        return row; // exact retry of an already-processed submission
      }
      if (row.status !== 'in_progress') {
        throw new ApiError(409, 'ALREADY_SUBMITTED', 'This attempt was already submitted');
      }

      const version = await client.query('SELECT questions FROM assessment_versions WHERE id = $1', [row.assessment_version_id]);
      let score = 0;
      try {
        const resp = await fetch(`${ANALYTICS_URL}/grade/mcq`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          signal: AbortSignal.timeout(5000),
          body: JSON.stringify({ questions: version.rows[0].questions, answers }),
        });
        if (!resp.ok) throw new Error(`analytics service returned ${resp.status}`);
        const data = await resp.json();
        score = data.score;
      } catch (e) {
        throw new ApiError(502, 'GRADING_SERVICE_UNAVAILABLE', 'Could not reach grading service');
      }

      const assessment = await client.query(
        `SELECT pass_score FROM assessments ass
         JOIN assessment_versions v ON v.assessment_id = ass.id WHERE v.id = $1`,
        [row.assessment_version_id]
      );
      const passed = score >= Number(assessment.rows[0].pass_score);

      const updated = await client.query(
        `UPDATE attempts SET status='graded', answers=$1, score=$2, passed=$3,
         submitted_at=now(), idempotency_key=$4 WHERE id=$5 RETURNING *`,
        [JSON.stringify(answers), score, passed, idempotencyKey, req.params.id]
      );
      await client.query(
        `INSERT INTO audit_log (actor_id, entity, entity_id, action, after) VALUES ($1,'attempt',$2,'graded',$3)`,
        [req.user!.id, req.params.id, JSON.stringify({ score, passed })]
      );
      return updated.rows[0];
    });
    res.json(result);
  } catch (err) { next(err); }
});
