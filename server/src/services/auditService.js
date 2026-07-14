import prisma from '../config/database.js';

export const createAuditLog = async ({
  action,
  entityType = null,
  entityId = null,
  details = null,
  ipAddress = null,
  userId = null,
  clientId = null,
}) => {
  try {
    await prisma.auditLog.create({
      data: {
        action,
        entityType,
        entityId,
        details: details ? JSON.stringify(details) : null,
        ipAddress,
        userId,
        clientId,
      },
    });
  } catch (error) {
    console.error('Audit log error:', error.message);
  }
};
