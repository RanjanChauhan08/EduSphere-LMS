import { Router } from 'express';
import { pool, withTransaction } from '../db';
import { requireAuth } from '../middleware/auth';
import { ApiError } from '../middleware/errorHandler';

export const certificatesRouter = Router();

// Certificate issuance is ALWAYS computed server-side from authoritative data
// (all assessments passed + all lessons complete), never accepted as a claim
// from the client. issued_by is fixed to 'system' here — a client can never
// set who issued it. UNIQUE(enrollment_id) prevents duplicate issuance even
// under a race (two concurrent requests after the final passing attempt).
certificatesRouter.post('/issue/:enrollmentId', requireAuth, async (req, res, next) => {
  try {
    const result = await withTransaction(async (client) => {
      const enr = await client.query('SELECT * FROM enrollments WHERE id = $1 FOR UPDATE', [req.params.enrollmentId]);
      if (enr.rowCount === 0) throw new ApiError(404, 'NOT_FOUND', 'Enrollment not found');
      if (enr.rows[0].learner_id !== req.user!.id) throw new ApiError(403, 'FORBIDDEN', 'Not your enrollment');

      const existing = await client.query('SELECT * FROM certificates WHERE enrollment_id = $1', [req.params.enrollmentId]);
      if ((existing.rowCount ?? 0) > 0) return existing.rows[0];

      const incompleteLessons = await client.query(
        `SELECT l.id FROM lessons l
         JOIN topics t ON t.id = l.topic_id
         WHERE t.course_id = $1
           AND l.id NOT IN (SELECT lesson_id FROM lesson_progress WHERE enrollment_id = $2 AND completed_at IS NOT NULL)`,
        [enr.rows[0].course_id, req.params.enrollmentId]
      );
      if ((incompleteLessons.rowCount ?? 0) > 0) throw new ApiError(423, 'INCOMPLETE', 'Not all lessons are complete');

      const failedAssessments = await client.query(
        `SELECT ass.id FROM assessments ass
         JOIN topics t ON t.id = ass.topic_id
         WHERE t.course_id = $1
           AND NOT EXISTS (
             SELECT 1 FROM attempts a
             JOIN assessment_versions v ON v.id = a.assessment_version_id
             WHERE v.assessment_id = ass.id AND a.enrollment_id = $2 AND a.passed = true)`,
        [enr.rows[0].course_id, req.params.enrollmentId]
      );
      if ((failedAssessments.rowCount ?? 0) > 0) throw new ApiError(423, 'ASSESSMENTS_INCOMPLETE', 'Not all assessments passed');

      const serial = `EDU-${Date.now().toString(36).toUpperCase()}-${req.params.enrollmentId.slice(0, 8)}`;
      const cert = await client.query(
        `INSERT INTO certificates (enrollment_id, serial_no, issued_by) VALUES ($1,$2,'system') RETURNING *`,
        [req.params.enrollmentId, serial]
      );
      await client.query(`UPDATE enrollments SET status='completed', completed_at=now() WHERE id = $1`, [req.params.enrollmentId]);
      await client.query(
        `INSERT INTO audit_log (actor_id, entity, entity_id, action, after) VALUES ($1,'certificate',$2,'issued',$3)`,
        [req.user!.id, cert.rows[0].id, JSON.stringify(cert.rows[0])]
      );
      return cert.rows[0];
    });
    res.status(201).json(result);
  } catch (err) { next(err); }
});

certificatesRouter.get('/:enrollmentId', requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM certificates WHERE enrollment_id = $1', [req.params.enrollmentId]);
    if (result.rowCount === 0) throw new ApiError(404, 'NOT_FOUND', 'No certificate issued yet');
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});
