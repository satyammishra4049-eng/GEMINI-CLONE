import mongoose, { Schema, model } from 'mongoose';
import { IMessage } from './Message';

export interface IChat {
  title: string;
  user: mongoose.Types.ObjectId;
  messages: IMessage[];
  model: string;
  pinned: boolean;
}

const chatSchema = new Schema<IChat>(
  {
    title: { type: String, required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    messages: { type: [Object], default: [] },
    model: { type: String, default: 'gemini-pro' },
    pinned: { type: Boolean, default: false }
  },
  { timestamps: true }
);

export default model<IChat>('Chat', chatSchema);
