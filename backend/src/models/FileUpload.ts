import mongoose, { Schema, model } from 'mongoose';

export interface IFileUpload {
  user: mongoose.Types.ObjectId;
  filename: string;
  path: string;
  mimeType: string;
  size: number;
}

const fileUploadSchema = new Schema<IFileUpload>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    filename: { type: String, required: true },
    path: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true }
  },
  { timestamps: true }
);

export default model<IFileUpload>('FileUpload', fileUploadSchema);
