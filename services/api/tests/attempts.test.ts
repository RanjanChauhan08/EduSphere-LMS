import request from 'supertest';
import jwt from 'jsonwebtoken';
process.env.JWT_SECRET = 'test-secret';

const state: any = {
  enrollment: { id: 'enr1', learner_id: 'learner1', course_id: 'course1' },
  assessment: { id: 'ass1', max_attempts: 2, deadline: null },
  version: { id: 'ver1', assessment_id: 'ass1' },
  attempts: [] as any[],
};

jest.mock('../src/db', () => ({
  pool: { query: jest.fn() },
  withTransaction: jest.fn(async (fn: any) => fn({ query: jest.fn() })),
}));

import { withTransaction } from '../src/db';

function mockClientForAttemptCount(count: number) {
  (withTransaction as jest.Mock).mockImplementationOnce(async (fn: any) => {
    const client = {
      query: jest.fn(async (sql: string) => {
        if (sql.includes('FROM enrollments')) return { rows: [{ learner_id: 'learner1' }], rowCount: 1 };
        if (sql.includes('FROM assessments')) return { rows: [state.assessment], rowCount: 1 };
        if (sql.includes('is_current = true')) return { rows: [state.version], rowCount: 1 };
        if (sql.includes('count(*)::int')) return { rows: [{ c: count }], rowCount: 1 };
        if (sql.startsWith('INSERT INTO attempts')) return { rows: [{ id: 'att1', attempt_no: count + 1 }], rowCount: 1 };
        return { rows: [], rowCount: 0 };
      }),
    };
    return fn(client);
  });
}

import { createApp } from '../src/app';
const app = createApp();
const token = jwt.sign({ id: 'learner1', role: 'learner' }, 'test-secret');

describe('attempts — attempt limits & authorization', () => {
  it('starts an attempt when under the limit (success path)', async () => {
    mockClientForAttemptCount(0);
    const res = await request(app).post('/api/v1/attempts').set('Authorization', `Bearer ${token}`).send({ enrollmentId: 'enr1', assessmentId: 'ass1' });
    expect(res.status).toBe(201);
  });

  it('rejects a new attempt once max_attempts is reached (boundary case)', async () => {
    mockClientForAttemptCount(2); // max_attempts is 2
    const res = await request(app).post('/api/v1/attempts').set('Authorization', `Bearer ${token}`).send({ enrollmentId: 'enr1', assessmentId: 'ass1' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ATTEMPT_LIMIT_EXCEEDED');
  });

  it('rejects requests with no auth token (failure path)', async () => {
    const res = await request(app).post('/api/v1/attempts').send({ enrollmentId: 'enr1', assessmentId: 'ass1' });
    expect(res.status).toBe(401);
  });

  it('rejects malformed body (invalid input)', async () => {
    const res = await request(app).post('/api/v1/attempts').set('Authorization', `Bearer ${token}`).send({});
    expect(res.status).toBe(400);
  });
});
