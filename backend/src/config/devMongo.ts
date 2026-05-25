import { MongoMemoryServer } from 'mongodb-memory-server';
import { logger } from '../utils/logger';

let memoryServer: MongoMemoryServer | null = null;

export const startDevMemoryMongo = async (): Promise<string> => {
  if (!memoryServer) {
    memoryServer = await MongoMemoryServer.create();
    logger.info('Started in-memory MongoDB for local development', {
      uri: memoryServer.getUri()
    });
  }
  return memoryServer.getUri();
};

export const stopDevMemoryMongo = async (): Promise<void> => {
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
};
