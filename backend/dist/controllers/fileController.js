"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.listFiles = exports.uploadFile = void 0;
const path_1 = __importDefault(require("path"));
const promises_1 = __importDefault(require("fs/promises"));
const FileUpload_1 = __importDefault(require("../models/FileUpload"));
const uploadFile = async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No file uploaded' });
        }
        const uploadDir = path_1.default.resolve(process.cwd(), 'backend', 'uploads');
        await promises_1.default.mkdir(uploadDir, { recursive: true });
        const file = await FileUpload_1.default.create({
            user: req.user._id,
            filename: req.file.originalname,
            path: req.file.path,
            mimeType: req.file.mimetype,
            size: req.file.size
        });
        res.status(201).json({ success: true, file });
    }
    catch (error) {
        next(error);
    }
};
exports.uploadFile = uploadFile;
const listFiles = async (req, res, next) => {
    try {
        const files = await FileUpload_1.default.find({ user: req.user._id });
        res.json({ success: true, files });
    }
    catch (error) {
        next(error);
    }
};
exports.listFiles = listFiles;
