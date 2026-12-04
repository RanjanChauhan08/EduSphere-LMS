import { Router } from 'express';
import { pool } from '../db';
import { requireAuth, requireRole } from '../middleware/auth';
import { ApiError } from '../middleware/errorHandler';

export const assessmentsRouter = Router();

// Editing a published assessment never mutates graded history in place —
// it creates a new version and flips is_current, so past attempts stay
// correctly attributed to the version the learner actually took.
assessmentsRouter.post('/', requireAuth, requireRole('course_author', 'instructor', 'administrator'), async (req, res, next) => {
  try {
    const { topicId, title, maxAttempts, passScore, deadline, questions } = req.body || {};
    if (!topicId || !title || !Array.isArray(questions) || questions.length === 0) {
      throw new ApiError(400, 'VALIDATION', 'topicId, title and a non-empty questions array are required');
    }
    const assessment = await pool.query(
      `INSERT INTO assessments (topic_id, title, max_attempts, pass_score, deadline)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [topicId, title, maxAttempts || 1, passScore || 70.0, deadline || null]
    );
    const version = await pool.query(
      `INSERT INTO assessment_versions (assessment_id, version_no, questions, is_current)
       VALUES ($1,1,$2,true) RETURNING *`,
      [assessment.rows[0].id, JSON.stringify(questions)]
    );
    res.status(201).json({ ...assessment.rows[0], currentVersion: version.rows[0] });
  } catch (err) { next(err); }
});

assessmentsRouter.put('/:id/questions', requireAuth, requireRole('course_author', 'instructor', 'administrator'), async (req, res, next) => {
  try {
    const { questions } = req.body || {};
    if (!Array.isArray(questions) || questions.length === 0) throw new ApiError(400, 'VALIDATION', 'questions array is required');
    const current = await pool.query(
      'SELECT version_no FROM assessment_versions WHERE assessment_id = $1 AND is_current = true',
      [req.params.id]
    );
    if (current.rowCount === 0) throw new ApiError(404, 'NOT_FOUND', 'Assessment not found');
    await pool.query('UPDATE assessment_versions SET is_current = false WHERE assessment_id = $1', [req.params.id]);
    const next_no = current.rows[0].version_no + 1;
    const version = await pool.query(
      `INSERT INTO assessment_versions (assessment_id, version_no, questions, is_current)
       VALUES ($1,$2,$3,true) RETURNING *`,
      [req.params.id, next_no, JSON.stringify(questions)]
    );
    res.status(201).json(version.rows[0]);
  } catch (err) { next(err); }
});

assessmentsRouter.get('/:id', async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT ass.id, ass.title, ass.max_attempts, ass.pass_score, ass.deadline,
              v.id AS version_id, v.version_no,
              (SELECT json_agg(json_build_object('id', q->>'id', 'type', q->>'type', 'prompt', q->>'prompt', 'options', q->'options'))
               FROM jsonb_array_elements(v.questions) q) AS questions
       FROM assessments ass JOIN assessment_versions v ON v.assessment_id = ass.id
       WHERE ass.id = $1 AND v.is_current = true`,
      [req.params.id]
    );
    if (result.rowCount === 0) throw new ApiError(404, 'NOT_FOUND', 'Assessment not found');
    res.json(result.rows[0]); // note: correct_option_id is stripped for learners
  } catch (err) { next(err); }
});
