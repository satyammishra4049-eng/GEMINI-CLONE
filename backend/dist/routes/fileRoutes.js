"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const authMiddleware_1 = require("../middleware/authMiddleware");
const requireDatabase_1 = require("../middleware/requireDatabase");
const fileController_1 = require("../controllers/fileController");
const router = express_1.default.Router();
const uploadPath = path_1.default.resolve(process.cwd(), 'backend', 'uploads');
const storage = multer_1.default.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadPath),
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
});
const upload = (0, multer_1.default)({ storage, limits: { fileSize: 25 * 1024 * 1024 } });
router.use(requireDatabase_1.requireDatabase, authMiddleware_1.requireAuth, authMiddleware_1.requireVerified);
router.post('/upload', upload.single('file'), fileController_1.uploadFile);
router.get('/', fileController_1.listFiles);
exports.default = router;
