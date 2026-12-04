import request from 'supertest';
process.env.JWT_SECRET = 'test-secret';

jest.mock('../src/db', () => {
  const users: any[] = [];
  return {
    pool: {
      query: jest.fn(async (sql: string, params: any[]) => {
        if (sql.startsWith('INSERT INTO users')) {
          const exists = users.find((u) => u.email === params[0]);
          if (exists) { const e: any = new Error('dup'); e.code = '23505'; throw e; }
          const user = { id: 'u' + (users.length + 1), email: params[0], password_hash: params[1], full_name: params[2], role: params[3] };
          users.push(user);
          return { rows: [user], rowCount: 1 };
        }
        if (sql.startsWith('SELECT * FROM users')) {
          const user = users.find((u) => u.email === params[0]);
          return { rows: user ? [user] : [], rowCount: user ? 1 : 0 };
        }
        return { rows: [], rowCount: 0 };
      }),
    },
    withTransaction: jest.fn(),
  };
});

import { createApp } from '../src/app';
const app = createApp();

describe('auth', () => {
  it('registers a new user (success path)', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({ email: 'a@test.com', password: 'secret123', fullName: 'A' });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
  });

  it('rejects registration missing required fields (invalid input)', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({ email: 'b@test.com' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('never allows self-assigning administrator role (authorization boundary)', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({ email: 'c@test.com', password: 'secret123', fullName: 'C', role: 'administrator' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('learner');
  });

  it('rejects duplicate email (failure path)', async () => {
    await request(app).post('/api/v1/auth/register').send({ email: 'dup@test.com', password: 'secret123', fullName: 'D' });
    const res = await request(app).post('/api/v1/auth/register').send({ email: 'dup@test.com', password: 'secret123', fullName: 'D2' });
    expect(res.status).toBe(409);
  });

  it('rejects wrong password on login (failure path)', async () => {
    await request(app).post('/api/v1/auth/register').send({ email: 'login@test.com', password: 'rightpass', fullName: 'L' });
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'login@test.com', password: 'wrongpass' });
    expect(res.status).toBe(401);
  });
});
