import express from 'express';
import cors from 'cors';
import pinoHttp from 'pino-http';
import { v4 as uuidv4 } from 'uuid';
import { pool } from './db';
import { errorHandler } from './middleware/errorHandler';
import { authRouter } from './routes/auth';
import { coursesRouter } from './routes/courses';
import { enrollmentsRouter } from './routes/enrollments';
import { progressRouter } from './routes/progress';
import { assessmentsRouter } from './routes/assessments';
import { attemptsRouter } from './routes/attempts';
import { submissionsRouter } from './routes/submissions';
import { certificatesRouter } from './routes/certificates';
import { notificationsRouter } from './routes/notifications';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));
  app.use((req, _res, next) => { req.requestId = uuidv4(); next(); });
  app.use(pinoHttp({ customProps: (req) => ({ requestId: (req as any).requestId }) }));

  // Health/readiness — used by orchestrators and the CI/deploy pipeline.
  app.get('/healthz', (_req, res) => res.json({ status: 'ok' }));
  app.get('/readyz', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ready' });
    } catch {
      res.status(503).json({ status: 'not-ready' });
    }
  });

  // API versioning: all business routes live under /api/v1.
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/courses', coursesRouter);
  app.use('/api/v1/enrollments', enrollmentsRouter);
  app.use('/api/v1/progress', progressRouter);
  app.use('/api/v1/assessments', assessmentsRouter);
  app.use('/api/v1/attempts', attemptsRouter);
  app.use('/api/v1/submissions', submissionsRouter);
  app.use('/api/v1/certificates', certificatesRouter);
  app.use('/api/v1/notifications', notificationsRouter);

  app.use((req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' }, requestId: req.requestId }));
  app.use(errorHandler);
  return app;
}
