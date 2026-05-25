import mongoose, { Schema, model } from 'mongoose';

export interface IPrompt {
  user: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  payload: string;
}

const promptSchema = new Schema<IPrompt>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    description: { type: String },
    payload: { type: String, required: true }
  },
  { timestamps: true }
);

export default model<IPrompt>('Prompt', promptSchema);
