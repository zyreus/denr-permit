import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

export const createDealerPrismaClient = () => new PrismaClient({
  datasources: {
    db: {
      url: env.DATABASE_URL_DEALER,
    },
  },
  log: env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
});

export default createDealerPrismaClient;
