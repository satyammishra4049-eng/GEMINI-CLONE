import { IUser } from '../models/User';

export const toPublicUser = (user: IUser | Record<string, unknown>) => {
  const doc = user as IUser;
  return {
    _id: doc._id?.toString(),
    name: doc.name,
    email: doc.email,
    phone: doc.phone,
    avatar: doc.avatar,
    oauthProvider: doc.oauthProvider,
    isVerified: doc.isVerified,
    preferences: doc.preferences,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt
  };
};
