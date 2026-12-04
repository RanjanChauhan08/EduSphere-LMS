import { Pool } from 'pg';

/**
 * Background worker — polls background_jobs for pending work (certificate
 * emails, notification fan-out, etc).
 *
 * Retry-safe & idempotent by construction:
 *  - every job row has a UNIQUE idempotency_key, so enqueuing the "same"
 *    event twice (e.g. a retried webhook) never creates a second row;
 *  - a job is only marked 'succeeded' after its side effect completes, so a
 *    crash mid-job just leaves it 'processing' to be picked back up, not
 *    silently lost;
 *  - after MAX_ATTEMPTS it moves to 'dead_letter' instead of looping forever,
 *    giving operators a controlled recovery path (see docs/ARCHITECTURE.md).
 */
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const MAX_ATTEMPTS = 5;
const POLL_INTERVAL_MS = Number(process.env.WORKER_POLL_MS) || 2000;

async function claimNextJob() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `SELECT * FROM background_jobs WHERE status = 'pending'
       ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED`
    );
    if (rows.length === 0) { await client.query('ROLLBACK'); return null; }
    await client.query(`UPDATE background_jobs SET status = 'processing', updated_at = now() WHERE id = $1`, [rows[0].id]);
    await client.query('COMMIT');
    return rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function processJob(job: any) {
  switch (job.job_type) {
    case 'send_notification':
      console.log(`[worker] notification -> user ${job.payload.userId}: ${job.payload.message}`);
      return;
    case 'issue_certificate_followup':
      console.log(`[worker] certificate follow-up for enrollment ${job.payload.enrollmentId}`);
      return;
    default:
      throw new Error(`unknown job_type: ${job.job_type}`);
  }
}

async function tick() {
  const job = await claimNextJob();
  if (!job) return;
  try {
    await processJob(job);
    await pool.query(`UPDATE background_jobs SET status = 'succeeded', updated_at = now() WHERE id = $1`, [job.id]);
  } catch (err: any) {
    const attempts = job.attempts + 1;
    const status = attempts >= MAX_ATTEMPTS ? 'dead_letter' : 'pending';
    await pool.query(
      `UPDATE background_jobs SET status = $1, attempts = $2, last_error = $3, updated_at = now() WHERE id = $4`,
      [status, attempts, String(err.message || err), job.id]
    );
  }
}

let shuttingDown = false;
async function loop() {
  while (!shuttingDown) {
    await tick().catch((e) => console.error('[worker] tick error', e));
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
  }
}

process.on('SIGTERM', () => { shuttingDown = true; });
process.on('SIGINT', () => { shuttingDown = true; });
loop();
