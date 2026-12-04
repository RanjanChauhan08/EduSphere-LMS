import fs from 'fs';
import path from 'path';
import { pool } from './db';

// Minimal, idempotent migration runner. Render's managed Postgres (unlike
// the local docker-compose Postgres, which auto-runs db/migrations/*.sql
// via /docker-entrypoint-initdb.d on first boot) does not run any init
// scripts, so the business API applies pending migrations itself on
// startup — tracked in schema_migrations so each file runs exactly once,
// safe to call on every boot/redeploy.
// dist/index.js runs from /app/dist (compiled from src/), and the
// Dockerfile copies db/ to /app/db, so the migrations dir sits one level
// up from the compiled file's directory, as `db/migrations`.
const MIGRATIONS_DIR = path.join(__dirname, '..', 'db', 'migrations');

export async function runMigrations(): Promise<void> {
  if (!fs.existsSync(MIGRATIONS_DIR)) {
    console.log(`migrate: no migrations dir at ${MIGRATIONS_DIR}, skipping`);
    return;
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  const applied = new Set(
    (await pool.query('SELECT filename FROM schema_migrations')).rows.map((r) => r.filename)
  );

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    console.log(`migrate: applying ${file}`);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
      await client.query('COMMIT');
      console.log(`migrate: applied ${file}`);
    } catch (err) {
      await client.query('ROLLBACK');
      console.error(`migrate: failed on ${file}:`, err);
      throw err;
    } finally {
      client.release();
    }
  }
}
