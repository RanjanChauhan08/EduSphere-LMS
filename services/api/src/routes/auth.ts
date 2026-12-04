import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../db';
import { signToken } from '../middleware/auth';
import { ApiError } from '../middleware/errorHandler';

export const authRouter = Router();

authRouter.post('/register', async (req, res, next) => {
  try {
    const { email, password, fullName, role } = req.body || {};
    if (!email || !password || !fullName) throw new ApiError(400, 'VALIDATION', 'email, password, fullName are required');
    const allowedRoles = ['learner', 'instructor', 'course_author', 'assessor'];
    const safeRole = allowedRoles.includes(role) ? role : 'learner'; // administrator can never be self-assigned
    const hash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, role) VALUES ($1,$2,$3,$4)
       RETURNING id, email, full_name, role`,
      [email.toLowerCase(), hash, fullName, safeRole]
    );
    const user = result.rows[0];
    const token = signToken({ id: user.id, role: user.role });
    res.status(201).json({ user, token });
  } catch (err: any) {
    if (err.code === '23505') return next(new ApiError(409, 'EMAIL_TAKEN', 'Email already registered'));
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) throw new ApiError(400, 'VALIDATION', 'email and password are required');
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
    }
    const token = signToken({ id: user.id, role: user.role });
    res.json({ user: { id: user.id, email: user.email, fullName: user.full_name, role: user.role }, token });
  } catch (err) {
    next(err);
  }
});
