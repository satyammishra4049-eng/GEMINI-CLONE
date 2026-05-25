import express from 'express';
import { requireAuth, requireVerified } from '../middleware/authMiddleware';
import { requireDatabase } from '../middleware/requireDatabase';
import {
  createChat,
  getChats,
  getChat,
  deleteChat,
  pinChat,
  streamResponse
} from '../controllers/chatController';

const router = express.Router();

router.use(requireDatabase, requireAuth, requireVerified);
router.get('/', getChats);
router.get('/:id', getChat);
router.post('/', createChat);
router.delete('/:id', deleteChat);
router.patch('/:id/pin', pinChat);
router.post('/stream', streamResponse);

export default router;
