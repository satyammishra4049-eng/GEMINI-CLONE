"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.updatePreferences = exports.getProfile = void 0;
const User_1 = __importDefault(require("../models/User"));
const getProfile = async (req, res, next) => {
    try {
        const user = await User_1.default.findById(req.user._id).select('-password');
        res.json({ success: true, user });
    }
    catch (error) {
        next(error);
    }
};
exports.getProfile = getProfile;
const updatePreferences = async (req, res, next) => {
    try {
        const { theme, language } = req.body;
        const user = await User_1.default.findByIdAndUpdate(req.user._id, { 'preferences.theme': theme, 'preferences.language': language }, { new: true }).select('-password');
        res.json({ success: true, user });
    }
    catch (error) {
        next(error);
    }
};
exports.updatePreferences = updatePreferences;
