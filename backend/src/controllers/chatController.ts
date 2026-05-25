import { Request, Response, NextFunction } from 'express';
import Chat from '../models/Chat';
import { callGeminiApi, streamGeminiResponse } from '../services/geminiService';
import { AuthRequest } from '../middleware/authMiddleware';

export const createChat = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { prompt, model, assistant } = req.body;
    if (!prompt) {
      return res.status(400).json({ success: false, message: 'Prompt is required' });
    }

    const messages = [{ role: 'user', content: prompt }];
    if (assistant) {
      messages.push({ role: 'assistant', content: assistant });
    }

    const chat = await Chat.create({
      title: prompt.slice(0, 40),
      user: req.user!._id,
      messages,
      model: model || 'gemini-pro'
    });

    res.status(201).json({ success: true, chat });
  } catch (error) {
    next(error);
  }
};

export const getChats = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const chats = await Chat.find({ user: req.user!._id }).sort({ pinned: -1, updatedAt: -1 });
    res.json({ success: true, chats });
  } catch (error) {
    next(error);
  }
};

export const getChat = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const chat = await Chat.findOne({ _id: req.params.id, user: req.user!._id });
    if (!chat) {
      return res.status(404).json({ success: false, message: 'Chat not found' });
    }
    res.json({ success: true, chat });
  } catch (error) {
    next(error);
  }
};

export const deleteChat = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    await Chat.findOneAndDelete({ _id: req.params.id, user: req.user!._id });
    res.json({ success: true, message: 'Chat deleted' });
  } catch (error) {
    next(error);
  }
};

export const pinChat = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const chat = await Chat.findOneAndUpdate(
      { _id: req.params.id, user: req.user!._id },
      { pinned: req.body.pinned },
      { new: true }
    );
    res.json({ success: true, chat });
  } catch (error) {
    next(error);
  }
};

export const streamResponse = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { messages, model } = req.body;
    if (!messages?.length) {
      return res.status(400).json({ success: false, message: 'Messages are required' });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.flushHeaders();

    await streamGeminiResponse(messages, (chunk) => {
      res.write(`data: ${chunk}\n\n`);
    }, model);

    res.write('event: done\ndata: done\n\n');
    res.end();
  } catch (error) {
    next(error);
  }
};
