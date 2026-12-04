import { Router } from 'express';
import { pool, withTransaction } from '../db';
import { requireAuth } from '../middleware/auth';
import { ApiError } from '../middleware/errorHandler';

export const progressRouter = Router();

async function assertOwnsEnrollment(enrollmentId: string, userId: string) {
  const e = await pool.query('SELECT learner_id FROM enrollments WHERE id = $1', [enrollmentId]);
  if (e.rowCount === 0) throw new ApiError(404, 'NOT_FOUND', 'Enrollment not found');
  if (e.rows[0].learner_id !== userId) throw new ApiError(403, 'FORBIDDEN', 'Not your enrollment');
}

// Sequential unlock: a lesson with prerequisites cannot be marked complete
// (and therefore the next lesson cannot unlock) until every prerequisite is
// complete. This is enforced here, server-side — the frontend's locked/unlocked
// display is cosmetic only and carries no authority.
progressRouter.post('/:enrollmentId/lessons/:lessonId/complete', requireAuth, async (req, res, next) => {
  try {
    await assertOwnsEnrollment(req.params.enrollmentId, req.user!.id);
    const result = await withTransaction(async (client) => {
      const prereqs = await client.query(
        'SELECT prerequisite_lesson_id FROM lesson_prerequisites WHERE lesson_id = $1',
        [req.params.lessonId]
      );
      for (const row of prereqs.rows) {
        const done = await client.query(
          'SELECT 1 FROM lesson_progress WHERE enrollment_id = $1 AND lesson_id = $2 AND completed_at IS NOT NULL',
          [req.params.enrollmentId, row.prerequisite_lesson_id]
        );
        if (done.rowCount === 0) {
          throw new ApiError(423, 'PREREQUISITE_INCOMPLETE', 'Complete the required prior lesson first');
        }
      }
      const upserted = await client.query(
        `INSERT INTO lesson_progress (enrollment_id, lesson_id, completed_at) VALUES ($1,$2, now())
         ON CONFLICT (enrollment_id, lesson_id) DO UPDATE SET completed_at = now()
         RETURNING *`,
        [req.params.enrollmentId, req.params.lessonId]
      );
      return upserted.rows[0];
    });
    res.json(result);
  } catch (err) { next(err); }
});

progressRouter.get('/:enrollmentId', requireAuth, async (req, res, next) => {
  try {
    await assertOwnsEnrollment(req.params.enrollmentId, req.user!.id);
    const result = await pool.query('SELECT * FROM lesson_progress WHERE enrollment_id = $1', [req.params.enrollmentId]);
    res.json({ data: result.rows });
  } catch (err) { next(err); }
});
