import { Router } from 'express';
import { pool } from '../db';
import { requireAuth } from '../middleware/auth';
import { ApiError } from '../middleware/errorHandler';

export const enrollmentsRouter = Router();

// Enrollment is the gate for everything downstream (progress, attempts,
// certificates). The UNIQUE(learner_id, course_id) DB constraint is the real
// guard against duplicate enrollment — this check just gives a clean 409.
enrollmentsRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    const { courseId } = req.body || {};
    if (!courseId) throw new ApiError(400, 'VALIDATION', 'courseId is required');
    const course = await pool.query('SELECT is_published FROM courses WHERE id = $1', [courseId]);
    if (course.rowCount === 0) throw new ApiError(404, 'NOT_FOUND', 'Course not found');
    if (!course.rows[0].is_published) throw new ApiError(400, 'NOT_PUBLISHED', 'Course is not published');
    const result = await pool.query(
      'INSERT INTO enrollments (learner_id, course_id) VALUES ($1,$2) RETURNING *',
      [req.user!.id, courseId]
    );
    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    if (err.code === '23505') return next(new ApiError(409, 'ALREADY_ENROLLED', 'Already enrolled in this course'));
    next(err);
  }
});

enrollmentsRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT e.*, c.title AS course_title FROM enrollments e
       JOIN courses c ON c.id = e.course_id WHERE e.learner_id = $1 ORDER BY e.enrolled_at DESC`,
      [req.user!.id]
    );
    res.json({ data: result.rows });
  } catch (err) { next(err); }
});
