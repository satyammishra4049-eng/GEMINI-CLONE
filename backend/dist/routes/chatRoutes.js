"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const authMiddleware_1 = require("../middleware/authMiddleware");
const requireDatabase_1 = require("../middleware/requireDatabase");
const chatController_1 = require("../controllers/chatController");
const router = express_1.default.Router();
router.use(requireDatabase_1.requireDatabase, authMiddleware_1.requireAuth, authMiddleware_1.requireVerified);
router.get('/', chatController_1.getChats);
router.get('/:id', chatController_1.getChat);
router.post('/', chatController_1.createChat);
router.delete('/:id', chatController_1.deleteChat);
router.patch('/:id/pin', chatController_1.pinChat);
router.post('/stream', chatController_1.streamResponse);
exports.default = router;
