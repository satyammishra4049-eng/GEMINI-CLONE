"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const authMiddleware_1 = require("../middleware/authMiddleware");
const requireDatabase_1 = require("../middleware/requireDatabase");
const userController_1 = require("../controllers/userController");
const router = express_1.default.Router();
router.use(requireDatabase_1.requireDatabase, authMiddleware_1.requireAuth);
router.get('/profile', userController_1.getProfile);
router.patch('/preferences', userController_1.updatePreferences);
exports.default = router;
