import { PoolClient } from 'pg';

// Generic idempotency helper for anything triggered by an external/client
// event that might be retried or duplicated (submissions, webhooks, jobs).
export async function withIdempotency<T>(
  client: PoolClient,
  table: string,
  key: string,
  fn: () => Promise<T>
): Promise<{ created: boolean; result?: T }> {
  const existing = await client.query(`SELECT 1 FROM ${table} WHERE idempotency_key = $1`, [key]);
  if ((existing.rowCount ?? 0) > 0) {
    return { created: false };
  }
  const result = await fn();
  return { created: true, result };
}

export function paginate(query: { page?: string; pageSize?: string }) {
  const page = Math.max(1, parseInt(query.page || '1', 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(query.pageSize || '20', 10) || 20));
  return { limit: pageSize, offset: (page - 1) * pageSize, page, pageSize };
}
