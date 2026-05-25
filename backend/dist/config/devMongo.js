"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.stopDevMemoryMongo = exports.startDevMemoryMongo = void 0;
const mongodb_memory_server_1 = require("mongodb-memory-server");
const logger_1 = require("../utils/logger");
let memoryServer = null;
const startDevMemoryMongo = async () => {
    if (!memoryServer) {
        memoryServer = await mongodb_memory_server_1.MongoMemoryServer.create();
        logger_1.logger.info('Started in-memory MongoDB for local development', {
            uri: memoryServer.getUri()
        });
    }
    return memoryServer.getUri();
};
exports.startDevMemoryMongo = startDevMemoryMongo;
const stopDevMemoryMongo = async () => {
    if (memoryServer) {
        await memoryServer.stop();
        memoryServer = null;
    }
};
exports.stopDevMemoryMongo = stopDevMemoryMongo;
