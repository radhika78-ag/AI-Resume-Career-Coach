import { Router } from 'express';
import {
  listResumes,
  getResume,
  createResume,
  updateResume,
  deleteResume,
  aiGenerateSummary,
  aiGenerateProjectDescription,
  aiGenerateExperienceBullets,
} from '../controllers/resumeController.js';
import { requireAuth } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';

const router = Router();

// All resume CRUD and AI generation routes require an authenticated session
router.use(requireAuth);

// Rate-limit Gemini API generation endpoints to protect quota
const aiLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 15 });

// AI generation routes MUST be registered before /:id
router.post('/ai/summary', aiLimiter, aiGenerateSummary);
router.post('/ai/project-description', aiLimiter, aiGenerateProjectDescription);
router.post('/ai/experience-bullets', aiLimiter, aiGenerateExperienceBullets);

// Resume CRUD routes (SQLite persistent, scoped to req.user.id)
router.get('/', listResumes);
router.post('/', createResume);
router.get('/:id', getResume);
router.put('/:id', updateResume);
router.delete('/:id', deleteResume);

export default router;
