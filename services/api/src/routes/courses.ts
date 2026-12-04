import { Router } from 'express';
import { pool } from '../db';
import { requireAuth, requireRole } from '../middleware/auth';
import { ApiError } from '../middleware/errorHandler';
import { paginate } from '../lib/idempotency';

export const coursesRouter = Router();

// Public catalog: published courses only, paginated.
coursesRouter.get('/', async (req, res, next) => {
  try {
    const { limit, offset, page, pageSize } = paginate(req.query as any);
    const total = await pool.query('SELECT count(*) FROM courses WHERE is_published = true');
    const result = await pool.query(
      'SELECT id, title, slug, description, price_cents FROM courses WHERE is_published = true ORDER BY created_at DESC LIMIT $1 OFFSET $2',
      [limit, offset]
    );
    res.json({ data: result.rows, page, pageSize, total: Number(total.rows[0].count) });
  } catch (err) { next(err); }
});

coursesRouter.get('/:id', async (req, res, next) => {
  try {
    const course = await pool.query('SELECT * FROM courses WHERE id = $1', [req.params.id]);
    if (course.rowCount === 0) throw new ApiError(404, 'NOT_FOUND', 'Course not found');
    const topics = await pool.query(
      `SELECT t.id, t.title, t.position,
         COALESCE(json_agg(json_build_object('id', l.id, 'title', l.title, 'contentType', l.content_type, 'position', l.position)
           ORDER BY l.position) FILTER (WHERE l.id IS NOT NULL), '[]') AS lessons
       FROM topics t LEFT JOIN lessons l ON l.topic_id = t.id
       WHERE t.course_id = $1 GROUP BY t.id ORDER BY t.position`,
      [req.params.id]
    );
    res.json({ ...course.rows[0], topics: topics.rows });
  } catch (err) { next(err); }
});

// Only the authoring roles may create/author course structure — enforced
// server-side regardless of what the UI hides or shows.
coursesRouter.post('/', requireAuth, requireRole('course_author', 'administrator'), async (req, res, next) => {
  try {
    const { title, slug, description, priceCents } = req.body || {};
    if (!title || !slug) throw new ApiError(400, 'VALIDATION', 'title and slug are required');
    const result = await pool.query(
      'INSERT INTO courses (author_id, title, slug, description, price_cents) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [req.user!.id, title, slug, description || null, priceCents || 0]
    );
    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    if (err.code === '23505') return next(new ApiError(409, 'SLUG_TAKEN', 'Slug already in use'));
    next(err);
  }
});

coursesRouter.post('/:id/topics', requireAuth, requireRole('course_author', 'administrator'), async (req, res, next) => {
  try {
    const owner = await pool.query('SELECT author_id FROM courses WHERE id = $1', [req.params.id]);
    if (owner.rowCount === 0) throw new ApiError(404, 'NOT_FOUND', 'Course not found');
    if (owner.rows[0].author_id !== req.user!.id && req.user!.role !== 'administrator') {
      throw new ApiError(403, 'FORBIDDEN', 'Not the course owner');
    }
    const { title, position } = req.body || {};
    if (!title || position == null) throw new ApiError(400, 'VALIDATION', 'title and position are required');
    const result = await pool.query(
      'INSERT INTO topics (course_id, title, position) VALUES ($1,$2,$3) RETURNING *',
      [req.params.id, title, position]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});
