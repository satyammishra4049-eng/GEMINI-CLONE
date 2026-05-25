/**
 * Run: npm run mongo:diagnose
 * Prints Atlas connectivity diagnostics and a ready-to-paste MONGO_URI_DIRECT.
 */
import '../config/env';
import { env } from '../config/env';
import {
  buildMongoConnectionUri,
  configureDns,
  fetchPublicIp,
  sanitizeMongoUri
} from '../config/mongodbUri';
import mongoose from 'mongoose';
import { logger } from '../utils/logger';

const main = async () => {
  configureDns(env.DNS_SERVERS);
  const publicIp = await fetchPublicIp();
  console.log('\n--- MongoDB Atlas diagnostics ---');
  console.log('Public IP (whitelist in Atlas):', publicIp ?? 'unknown');
  console.log('FORCE_IPV4:', env.FORCE_IPV4);
  console.log('DNS_SERVERS:', env.DNS_SERVERS.join(', '));

  if (!env.MONGO_URI) {
    console.error('MONGO_URI is not set.');
    process.exit(1);
  }

  const built = await buildMongoConnectionUri(env.MONGO_URI, env.MONGO_URI_DIRECT, env.DNS_SERVERS);
  console.log('URI source:', built.source);
  console.log('Sanitized URI:', sanitizeMongoUri(built.uri));
  console.log('\nPaste into .env as MONGO_URI_DIRECT (optional, skips SRV DNS):');
  console.log(`MONGO_URI_DIRECT=${built.uri}`);

  if (built.diagnostics.warnings.length) {
    console.log('\nWarnings:', built.diagnostics.warnings);
  }

  try {
    await mongoose.connect(built.uri, {
      serverSelectionTimeoutMS: 20_000,
      family: env.FORCE_IPV4 ? 4 : undefined,
      autoSelectFamily: false
    });
    await mongoose.connection.db?.admin().command({ ping: 1 });
    console.log('\n✅ Connection test: SUCCESS');
    await mongoose.disconnect();
    process.exit(0);
  } catch (error: unknown) {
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
  logger.error('mongo:diagnose failed', error);
  process.exit(1);
});
