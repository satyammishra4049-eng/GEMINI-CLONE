import { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs/promises';
import FileUpload from '../models/FileUpload';
import { AuthRequest } from '../middleware/authMiddleware';

export const uploadFile = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    const uploadDir = path.resolve(process.cwd(), 'backend', 'uploads');
    await fs.mkdir(uploadDir, { recursive: true });

    const file = await FileUpload.create({
      user: req.user!._id,
      filename: req.file.originalname,
      path: req.file.path,
      mimeType: req.file.mimetype,
      size: req.file.size
    });

    res.status(201).json({ success: true, file });
  } catch (error) {
    next(error);
  }
};

export const listFiles = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const files = await FileUpload.find({ user: req.user!._id });
    res.json({ success: true, files });
  } catch (error) {
    next(error);
  }
};
