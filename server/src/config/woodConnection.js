import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

export const createWoodPrismaClient = () => new PrismaClient({
  datasources: {
    db: {
      url: env.DATABASE_URL_WOOD,
    },
  },
  log: env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
});

export default createWoodPrismaClient;
