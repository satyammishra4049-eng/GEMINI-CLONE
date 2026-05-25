import express from 'express';
import multer from 'multer';
import path from 'path';
import { requireAuth, requireVerified } from '../middleware/authMiddleware';
import { requireDatabase } from '../middleware/requireDatabase';
import { uploadFile, listFiles } from '../controllers/fileController';

const router = express.Router();
const uploadPath = path.resolve(process.cwd(), 'backend', 'uploads');
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadPath),
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
});

const upload = multer({ storage, limits: { fileSize: 25 * 1024 * 1024 } });

router.use(requireDatabase, requireAuth, requireVerified);
router.post('/upload', upload.single('file'), uploadFile);
router.get('/', listFiles);

export default router;
