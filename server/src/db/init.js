import { fileURLToPath } from 'node:url';
import { getDb, closeDb } from './connection.js';
import { applySchema } from './schema.js';
import { config } from '../config/env.js';

export function initDatabase(customPath) {
  const db = getDb(customPath);
  applySchema(db);
  return db;
}

// Allow running directly via `npm run db:init`
const isDirectRun =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isDirectRun) {
  try {
    initDatabase();
    console.log(`SQLite database initialized successfully at: ${config.dbPath}`);
  } catch (err) {
    console.error('Failed to initialize SQLite database:', err.message);
    process.exitCode = 1;
  } finally {
    closeDb();
  }
}
