import prisma from '../config/database.js';
import { AppError } from '../utils/response.js';
import { formatDate } from '../utils/helpers.js';

const OFFICE = {
  cenro: 'Community Environment and Natural Resources Office (CENRO) – New Corella',
  province: 'Province of Davao del Norte',
};

export const buildExpirationMessage = (permit, daysUntil) => {
  const holder = permit.permHoldr || 'Permit Holder';
  const permNo = permit.permNo || 'N/A';
  const expiry = permit.dateExpy ? formatDate(permit.dateExpy) : 'N/A';

  if (daysUntil < 0) {
    return {
      title: 'Permit Has Expired',
      message: `Dear ${holder},\n\nYour permit ${permNo} expired on ${expiry}.\n\nPlease visit ${OFFICE.cenro}, ${OFFICE.province}, to process your renewal immediately.`,
      type: 'EXPIRED_PERMIT',
    };
  }

  const dayText = daysUntil === 0 ? 'today' : daysUntil === 1 ? 'tomorrow' : `in ${daysUntil} days`;
  return {
    title: 'Permit Expiration Reminder',
    message: `Dear ${holder},\n\nYour permit ${permNo} will expire on ${expiry} (${dayText}).\n\nPlease visit ${OFFICE.cenro}, ${OFFICE.province}, to process your renewal.`,
    type: 'EXPIRATION_REMINDER',
  };
};

/**
 * Create in-app notification for a client. Safe if clientId missing.
 */
export const createInAppNotification = async ({
  clientId,
  userId,
  permitId = null,
  title,
  message,
  type,
  sentBy = 'System',
}) => {
  const recipientId = userId || clientId;
  if (!recipientId) return null;

  return prisma.notification.create({
    data: {
      userId: recipientId,
      permitId: permitId ? parseInt(permitId, 10) : null,
      title,
      message,
      type,
      status: 'UNREAD',
      isRead: false,
      sentBy,
    },
  });
};

export const createExpirationInAppNotification = async (permit, daysUntil, sentBy = 'System') => {
  if (!permit.userId) return null;
  const { title, message, type } = buildExpirationMessage(permit, daysUntil);
  return createInAppNotification({
    userId: permit.userId,
    permitId: permit.id,
    title,
    message,
    type,
    sentBy,
  });
};

export const getClientNotifications = async (clientId, query = {}) => {
  const { type, isRead, page = 1, limit = 50 } = query;
  const where = { userId: clientId };
  if (type) where.type = type;
  if (isRead === 'true') where.isRead = true;
  if (isRead === 'false') where.isRead = false;

  const take = Math.min(parseInt(limit, 10) || 50, 100);
  const skip = (parseInt(page, 10) - 1) * take;

  const [items, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      include: {
        permit: {
          select: {
            id: true, permNo: true, permHoldr: true, dateIssd: true, dateExpy: true, status: true, muniCity: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId: clientId, isRead: false } }),
  ]);

  return {
    items,
    unreadCount,
    pagination: {
      page: parseInt(page, 10),
      limit: take,
      total,
      totalPages: Math.ceil(total / take),
    },
  };
};

export const getUnreadCount = async (clientId) => {
  return prisma.notification.count({ where: { userId: clientId, isRead: false } });
};

export const markAsRead = async (id, clientId) => {
  const note = await prisma.notification.findFirst({
    where: { id: parseInt(id, 10), userId: clientId },
  });
  if (!note) throw new AppError('Notification not found', 404);

  return prisma.notification.update({
    where: { id: note.id },
    data: { isRead: true, status: 'READ' },
  });
};

export const markAllAsRead = async (clientId) => {
  const result = await prisma.notification.updateMany({
    where: { userId: clientId, isRead: false },
    data: { isRead: true, status: 'READ' },
  });
  return { count: result.count };
};

export const deleteClientNotification = async (id, clientId) => {
  const note = await prisma.notification.findFirst({
    where: { id: parseInt(id, 10), userId: clientId },
  });
  if (!note) throw new AppError('Notification not found', 404);
  await prisma.notification.delete({ where: { id: note.id } });
  return { deleted: true };
};

/** Admin: list all in-app notifications with filters */
export const adminListNotifications = async (query = {}, districtFilter) => {
  const {
    clientId, permitId, type, status, isRead, muniCity, district, search, page = 1, limit = 20,
  } = query;

  const where = {};
  if (clientId) where.userId = parseInt(clientId, 10);
  if (permitId) where.permitId = parseInt(permitId, 10);
  if (type) where.type = type;
  if (status) where.status = status;
  if (isRead === 'true') where.isRead = true;
  if (isRead === 'false') where.isRead = false;

  const permitFilter = {};
  if (districtFilter) permitFilter.district = districtFilter;
  if (district) permitFilter.district = district;
  if (muniCity) permitFilter.muniCity = muniCity;

  if (Object.keys(permitFilter).length) {
    where.permit = permitFilter;
  }

  if (search) {
    where.OR = [
      { title: { contains: search } },
      { message: { contains: search } },
      { sentBy: { contains: search } },
    ];
  }

  const take = Math.min(parseInt(limit, 10) || 20, 100);
  const skip = (parseInt(page, 10) - 1) * take;

  const [items, total] = await Promise.all([
    prisma.notification.findMany({
      where,
      include: {
        user: { select: { id: true, fullname: true, email: true } },
        permit: { select: { id: true, permNo: true, muniCity: true, district: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    }),
    prisma.notification.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page: parseInt(page, 10),
      limit: take,
      total,
      totalPages: Math.ceil(total / take),
    },
  };
};

export const adminCreateNotification = async (data, user) => {
  const {
    title, message, type = 'ANNOUNCEMENT',
    clientId, permitId, audience = 'single',
    municipality, district,
  } = data;

  if (!title?.trim() || !message?.trim()) {
    throw new AppError('Title and message are required', 400);
  }

  const sentBy = user?.fullname || 'Administrator';
  let clients = [];

  if (audience === 'single') {
    if (!clientId) throw new AppError('Client is required', 400);
    const client = await prisma.user.findFirst({ where: { id: parseInt(clientId, 10), role: 'CLIENT' } });
    if (!client) throw new AppError('Client not found', 404);
    clients = [client];
  } else if (audience === 'all') {
    clients = await prisma.user.findMany({ where: { role: 'CLIENT' } });
  } else if (audience === 'municipality') {
    if (!municipality) throw new AppError('Municipality is required', 400);
    const permits = await prisma.permit.findMany({
      where: { muniCity: municipality, userId: { not: null } },
      select: { userId: true },
      distinct: ['userId'],
    });
    const ids = permits.map((p) => p.userId).filter(Boolean);
    clients = await prisma.user.findMany({ where: { id: { in: ids }, role: 'CLIENT' } });
  } else if (audience === 'district') {
    if (!district) throw new AppError('District is required', 400);
    const permits = await prisma.permit.findMany({
      where: { district, userId: { not: null } },
      select: { userId: true },
      distinct: ['userId'],
    });
    const ids = permits.map((p) => p.userId).filter(Boolean);
    clients = await prisma.user.findMany({ where: { id: { in: ids }, role: 'CLIENT' } });
  } else if (audience === 'expiring') {
    const permits = await prisma.permit.findMany({
      where: { status: 'EXPIRING_SOON', userId: { not: null } },
      select: { userId: true },
      distinct: ['userId'],
    });
    clients = await prisma.user.findMany({
      where: { id: { in: permits.map((p) => p.userId).filter(Boolean) }, role: 'CLIENT' },
    });
  } else if (audience === 'expired') {
    const permits = await prisma.permit.findMany({
      where: { status: 'EXPIRED', userId: { not: null } },
      select: { userId: true },
      distinct: ['userId'],
    });
    clients = await prisma.user.findMany({
      where: { id: { in: permits.map((p) => p.userId).filter(Boolean) }, role: 'CLIENT' },
    });
  }

  const created = [];
  for (const client of clients) {
    let linkedPermitId = permitId ? parseInt(permitId, 10) : null;
    if (!linkedPermitId && (audience === 'expiring' || audience === 'expired' || audience === 'municipality' || audience === 'district')) {
      const p = await prisma.permit.findFirst({
        where: {
          userId: client.id,
          ...(audience === 'expiring' ? { status: 'EXPIRING_SOON' } : {}),
          ...(audience === 'expired' ? { status: 'EXPIRED' } : {}),
          ...(audience === 'municipality' ? { muniCity: municipality } : {}),
          ...(audience === 'district' ? { district } : {}),
        },
        orderBy: { dateExpy: 'asc' },
      });
      linkedPermitId = p?.id || null;
    }

    created.push(
      await createInAppNotification({
        userId: client.id,
        permitId: linkedPermitId,
        title: title.trim(),
        message: message.trim(),
        type,
        sentBy,
      })
    );
  }

  return { count: created.length, notifications: created };
};

export const adminUpdateNotification = async (id, data) => {
  const existing = await prisma.notification.findUnique({ where: { id: parseInt(id, 10) } });
  if (!existing) throw new AppError('Notification not found', 404);

  const update = {};
  if (data.title !== undefined) update.title = data.title;
  if (data.message !== undefined) update.message = data.message;
  if (data.type !== undefined) update.type = data.type;
  if (data.status !== undefined) update.status = data.status;
  if (data.isRead !== undefined) {
    update.isRead = data.isRead;
    update.status = data.isRead ? 'READ' : 'UNREAD';
  }

  return prisma.notification.update({
    where: { id: existing.id },
    data: update,
    include: {
      user: { select: { id: true, fullname: true, email: true } },
      permit: { select: { id: true, permNo: true } },
    },
  });
};

export const adminDeleteNotification = async (id) => {
  const existing = await prisma.notification.findUnique({ where: { id: parseInt(id, 10) } });
  if (!existing) throw new AppError('Notification not found', 404);
  await prisma.notification.delete({ where: { id: existing.id } });
  return { deleted: true };
};

export const mapEmailTypeToInApp = (notificationType) => {
  if (notificationType === 'POST_EXPIRY') return { inAppType: 'EXPIRED_PERMIT' };
  if (notificationType === 'RENEWAL') return { inAppType: 'RENEWAL_APPROVED' };
  if (String(notificationType || '').startsWith('EXPIRY')) {
    return { inAppType: 'EXPIRATION_REMINDER' };
  }
  if (notificationType === 'MANUAL' || notificationType === 'GENERAL') {
    return { inAppType: 'EXPIRATION_REMINDER' };
  }
  return { inAppType: 'SYSTEM' };
};
