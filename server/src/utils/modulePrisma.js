import prisma from '../config/database.js';
import { createWoodPrismaClient } from '../config/woodConnection.js';
import { createDealerPrismaClient } from '../config/dealerConnection.js';

const woodPrisma = createWoodPrismaClient();
const dealerPrisma = createDealerPrismaClient();

export const getPrismaForModule = (module) => {
  if (module === 'dealer' || module === 'lumber_dealer' || module === 'lumber-dealer') return dealerPrisma;
  return woodPrisma;
};

export const getPrismaFromRequest = (req) => getPrismaForModule(req.permitModule || req.headers['x-permit-module'] || req.body?.module || 'wood');

export const withModulePrisma = (module, callback) => callback(getPrismaForModule(module));

export const defaultPrisma = prisma;
