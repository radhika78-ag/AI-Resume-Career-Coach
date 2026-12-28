import { config } from './config/env.js';
import { initDatabase } from './db/init.js';
import { closeDb } from './db/connection.js';
import { createApp } from './app.js';

initDatabase();
const app = createApp();

const server = app.listen(config.port, () => {
  console.log(
    `AI Resume & Career Coach API listening on http://localhost:${config.port} (${config.nodeEnv})`
  );
  console.log(`SQLite database: ${config.dbPath}`);
});

function shutdown(signal) {
  console.log(`\n${signal} received. Closing server and SQLite database...`);
  server.close(() => {
    closeDb();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
