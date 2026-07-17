import prisma from '../config/database.js';

export const addTimelineEvent = async ({
  permitId,
  eventType,
  title,
  remarks = null,
  user = null,
  metadata = null,
}) => {
  try {
    await prisma.permitTimeline.create({
      data: {
        permitId,
        eventType,
        title,
        remarks,
        userName: user?.fullname || null,
        userId: user?.userType === 'admin' ? user.id : null,
        metadata: metadata ? JSON.stringify(metadata) : null,
      },
    });
  } catch (error) {
    console.error('Timeline error:', error.message);
  }
};

export const getPermitTimeline = async (permitId) => {
  return prisma.permitTimeline.findMany({
    where: { permitId: parseInt(permitId, 10) },
    orderBy: { createdAt: 'desc' },
  });
};
