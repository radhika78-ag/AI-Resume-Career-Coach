import { Router } from 'express';
import { getProfile, updateProfile } from '../controllers/profileController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// All profile routes require a valid authenticated session cookie
router.use(requireAuth);

router.get('/', getProfile);
router.put('/', updateProfile);

export default router;
