import request from 'supertest';
import jwt from 'jsonwebtoken';
process.env.JWT_SECRET = 'test-secret';

jest.mock('../src/db', () => ({
  pool: { query: jest.fn() },
  withTransaction: jest.fn(),
}));
import { withTransaction } from '../src/db';
import { createApp } from '../src/app';
const app = createApp();
const token = jwt.sign({ id: 'learner1', role: 'learner' }, 'test-secret');

describe('certificates — cannot be forged or duplicated', () => {
  it('refuses to issue a certificate while assessments are incomplete (boundary/failure path)', async () => {
    (withTransaction as jest.Mock).mockImplementationOnce(async (fn: any) => {
      const client = {
        query: jest.fn(async (sql: string) => {
          if (sql.includes('FROM enrollments')) return { rows: [{ id: 'enr1', learner_id: 'learner1', course_id: 'course1' }], rowCount: 1 };
          if (sql.includes('FROM certificates')) return { rows: [], rowCount: 0 };
          if (sql.includes('incompleteLessons') || sql.includes('NOT IN')) return { rows: [], rowCount: 0 };
          if (sql.includes('NOT EXISTS')) return { rows: [{ id: 'ass1' }], rowCount: 1 }; // a failed assessment remains
          return { rows: [], rowCount: 0 };
        }),
      };
      return fn(client);
    });
    const res = await request(app).post('/api/v1/certificates/issue/enr1').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(423);
    expect(res.body.error.code).toBe('ASSESSMENTS_INCOMPLETE');
  });

  it('is idempotent — re-requesting an already-issued certificate returns the same one (success path)', async () => {
    const existingCert = { id: 'cert1', enrollment_id: 'enr1', serial_no: 'EDU-X' };
    (withTransaction as jest.Mock).mockImplementationOnce(async (fn: any) => {
      const client = {
        query: jest.fn(async (sql: string) => {
          if (sql.includes('FROM enrollments')) return { rows: [{ id: 'enr1', learner_id: 'learner1', course_id: 'course1' }], rowCount: 1 };
          if (sql.includes('FROM certificates')) return { rows: [existingCert], rowCount: 1 };
          return { rows: [], rowCount: 0 };
        }),
      };
      return fn(client);
    });
    const res = await request(app).post('/api/v1/certificates/issue/enr1').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.serial_no).toBe('EDU-X');
  });

  it('refuses to issue a certificate for someone else\'s enrollment (authorization boundary)', async () => {
    (withTransaction as jest.Mock).mockImplementationOnce(async (fn: any) => {
      const client = { query: jest.fn(async () => ({ rows: [{ id: 'enr2', learner_id: 'someone-else', course_id: 'course1' }], rowCount: 1 })) };
      return fn(client);
    });
    const res = await request(app).post('/api/v1/certificates/issue/enr2').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });
});
