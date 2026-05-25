import express from 'express';
import { requireAuth } from '../middleware/authMiddleware';
import { requireDatabase } from '../middleware/requireDatabase';
import { getProfile, updatePreferences } from '../controllers/userController';

const router = express.Router();

router.use(requireDatabase, requireAuth);
router.get('/profile', getProfile);
router.patch('/preferences', updatePreferences);

export default router;
