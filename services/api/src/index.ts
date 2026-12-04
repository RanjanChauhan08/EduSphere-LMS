import { createApp } from './app';
import { pool } from './db';
import { runMigrations } from './migrate';

const port = Number(process.env.PORT) || 4000;

async function start() {
  await runMigrations();
  const app = createApp();
  const server = app.listen(port, () => {
    console.log(`edusphere-api listening on :${port}`);
  });

  // Graceful shutdown: stop accepting new connections, let in-flight requests
  // finish, then close the DB pool — avoids dropped requests on deploy/restart.
  function shutdown(signal: string) {
    console.log(`${signal} received, shutting down gracefully`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('startup failed:', err);
  process.exit(1);
});
