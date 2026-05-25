"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toPublicUser = void 0;
const toPublicUser = (user) => {
    const doc = user;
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
exports.toPublicUser = toPublicUser;
