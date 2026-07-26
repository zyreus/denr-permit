import { getPrismaForModule } from '../utils/modulePrisma.js';

export const createAuditLog = async ({
  action,
  entityType = null,
  entityId = null,
  details = null,
  ipAddress = null,
  userId = null,
  module = null,
}) => {
  try {
    const prisma = module ? getPrismaForModule(module) : (await import('../config/database.js')).default;
    await prisma.auditLog.create({
      data: {
        action,
        entityType,
        entityId,
        details: details ? JSON.stringify(details) : null,
        ipAddress,
        userId,
      },
    });
  } catch (error) {
    console.error('Audit log error:', error.message);
  }
};
