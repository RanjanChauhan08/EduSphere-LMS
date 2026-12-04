import { Router } from 'express';
import { pool } from '../db';
import { requireAuth, requireRole } from '../middleware/auth';
import { ApiError } from '../middleware/errorHandler';

export const submissionsRouter = Router();

// One submission per (assignment, enrollment) — UNIQUE constraint backs this.
submissionsRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    const { assignmentId, enrollmentId, fileUrl, textContent } = req.body || {};
    if (!assignmentId || !enrollmentId) throw new ApiError(400, 'VALIDATION', 'assignmentId and enrollmentId are required');
    const enr = await pool.query('SELECT learner_id FROM enrollments WHERE id = $1', [enrollmentId]);
    if (enr.rowCount === 0) throw new ApiError(404, 'NOT_FOUND', 'Enrollment not found');
    if (enr.rows[0].learner_id !== req.user!.id) throw new ApiError(403, 'FORBIDDEN', 'Not your enrollment');
    const result = await pool.query(
      `INSERT INTO assignment_submissions (assignment_id, enrollment_id, file_url, text_content)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [assignmentId, enrollmentId, fileUrl || null, textContent || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    if (err.code === '23505') return next(new ApiError(409, 'DUPLICATE_SUBMISSION', 'Already submitted for this assignment'));
    next(err);
  }
});

// Only assessors/instructors/admins may grade — checked server-side.
submissionsRouter.post('/:id/grade', requireAuth, requireRole('assessor', 'instructor', 'administrator'), async (req, res, next) => {
  try {
    const { scores } = req.body || {}; // [{criterion, points, feedback}]
    if (!Array.isArray(scores) || scores.length === 0) throw new ApiError(400, 'VALIDATION', 'scores array is required');
    const sub = await pool.query('SELECT id FROM assignment_submissions WHERE id = $1', [req.params.id]);
    if (sub.rowCount === 0) throw new ApiError(404, 'NOT_FOUND', 'Submission not found');
    for (const s of scores) {
      await pool.query(
        `INSERT INTO rubric_scores (submission_id, assessor_id, criterion, points, feedback)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (submission_id, criterion) DO UPDATE SET points = EXCLUDED.points, feedback = EXCLUDED.feedback`,
        [req.params.id, req.user!.id, s.criterion, s.points, s.feedback || null]
      );
    }
    await pool.query(`UPDATE assignment_submissions SET status = 'graded' WHERE id = $1`, [req.params.id]);
    const final = await pool.query('SELECT * FROM rubric_scores WHERE submission_id = $1', [req.params.id]);
    res.json({ data: final.rows });
  } catch (err) { next(err); }
});
