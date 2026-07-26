import { AsyncLocalStorage } from 'node:async_hooks';
import { PrismaClient } from '@prisma/client';
import { createWoodPrismaClient } from './woodConnection.js';
import { createDealerPrismaClient } from './dealerConnection.js';

const woodPrisma = createWoodPrismaClient();
const dealerPrisma = createDealerPrismaClient();
const asyncLocalStorage = new AsyncLocalStorage();

export const getCurrentModule = () => {
  const store = asyncLocalStorage.getStore();
  return store?.permitModule || 'wood';
};

export const getCurrentPrisma = () => {
  return getCurrentModule() === 'dealer' ? dealerPrisma : woodPrisma;
};

const prismaProxy = new Proxy({}, {
  get(_, prop) {
    const client = getCurrentPrisma();
    const value = client[prop];
    return typeof value === 'function' ? value.bind(client) : value;
  },
});

export const runWithModule = (module, callback) => asyncLocalStorage.run({ permitModule: module }, callback);
export { asyncLocalStorage };

export default prismaProxy;
