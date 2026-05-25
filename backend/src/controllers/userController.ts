import { Request, Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/authMiddleware';
import User from '../models/User';

export const getProfile = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const user = await User.findById(req.user!._id).select('-password');
    res.json({ success: true, user });
  } catch (error) {
    next(error);
  }
};

export const updatePreferences = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { theme, language } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user!._id,
      { 'preferences.theme': theme, 'preferences.language': language },
      { new: true }
    ).select('-password');
    res.json({ success: true, user });
  } catch (error) {
    next(error);
  }
};
