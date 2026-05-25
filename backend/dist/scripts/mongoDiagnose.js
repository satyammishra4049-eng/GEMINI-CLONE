"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Run: npm run mongo:diagnose
 * Prints Atlas connectivity diagnostics and a ready-to-paste MONGO_URI_DIRECT.
 */
require("../config/env");
const env_1 = require("../config/env");
const mongodbUri_1 = require("../config/mongodbUri");
const mongoose_1 = __importDefault(require("mongoose"));
const logger_1 = require("../utils/logger");
const main = async () => {
    (0, mongodbUri_1.configureDns)(env_1.env.DNS_SERVERS);
    const publicIp = await (0, mongodbUri_1.fetchPublicIp)();
    console.log('\n--- MongoDB Atlas diagnostics ---');
    console.log('Public IP (whitelist in Atlas):', publicIp ?? 'unknown');
    console.log('FORCE_IPV4:', env_1.env.FORCE_IPV4);
    console.log('DNS_SERVERS:', env_1.env.DNS_SERVERS.join(', '));
    if (!env_1.env.MONGO_URI) {
        console.error('MONGO_URI is not set.');
        process.exit(1);
    }
    const built = await (0, mongodbUri_1.buildMongoConnectionUri)(env_1.env.MONGO_URI, env_1.env.MONGO_URI_DIRECT, env_1.env.DNS_SERVERS);
    console.log('URI source:', built.source);
    console.log('Sanitized URI:', (0, mongodbUri_1.sanitizeMongoUri)(built.uri));
    console.log('\nPaste into .env as MONGO_URI_DIRECT (optional, skips SRV DNS):');
    console.log(`MONGO_URI_DIRECT=${built.uri}`);
    if (built.diagnostics.warnings.length) {
        console.log('\nWarnings:', built.diagnostics.warnings);
    }
    try {
        await mongoose_1.default.connect(built.uri, {
            serverSelectionTimeoutMS: 20000,
            family: env_1.env.FORCE_IPV4 ? 4 : undefined,
            autoSelectFamily: false
        });
        await mongoose_1.default.connection.db?.admin().command({ ping: 1 });
        console.log('\n✅ Connection test: SUCCESS');
        await mongoose_1.default.disconnect();
        process.exit(0);
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error('\n❌ Connection test: FAILED');
        console.error(message);
        if (/whitelist|IP that isn't/i.test(message) && publicIp) {
            console.error(`\n→ Add ${publicIp} to Atlas → Network Access → Add IP Address`);
        }
        process.exit(1);
    }
};
main().catch((error) => {
    logger_1.logger.error('mongo:diagnose failed', error);
    process.exit(1);
});
