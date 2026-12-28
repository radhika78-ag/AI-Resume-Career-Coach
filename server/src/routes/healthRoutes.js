import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

router.get('/', (_req, res) => {
  try {
    const db = getDb();
    const row = db.prepare('SELECT 1 AS ok').get();
    res.status(200).json({
      ok: true,
      status: 'healthy',
      service: 'ai-resume-career-coach-api',
      database: row?.ok === 1 ? 'connected' : 'unknown',
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({
      ok: false,
      status: 'unhealthy',
      database: 'disconnected',
      timestamp: new Date().toISOString(),
    });
  }
});

export default router;
