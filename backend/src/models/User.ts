import mongoose, { Schema, model, Document } from 'mongoose';

export interface IUser extends Document {
  name: string;
  email: string;
  password?: string;
  phone?: string;
  googleId?: string;
  avatar?: string;
  oauthProvider?: string;
  isVerified: boolean;
  verificationCode?: string;
  verificationExpires?: Date;
  preferences: {
    theme: 'light' | 'dark';
    language: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, select: false },
    phone: { type: String, trim: true },
    googleId: { type: String },
    avatar: { type: String },
    oauthProvider: { type: String, default: 'local' },
    isVerified: { type: Boolean, default: false },
    verificationCode: { type: String, select: false },
    verificationExpires: { type: Date, select: false },
    preferences: {
      theme: { type: String, enum: ['light', 'dark'], default: 'dark' },
      language: { type: String, default: 'en' }
    }
  },
  { timestamps: true }
);

export default model<IUser>('User', userSchema);
