import { Pool } from 'pg';

// Single pool, shared across requests. Every multi-step write goes through
// withTransaction so partial failures never leave inconsistent state.
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://edusphere:edusphere@localhost:5432/edusphere',
});

export async function withTransaction<T>(fn: (client: import('pg').PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
