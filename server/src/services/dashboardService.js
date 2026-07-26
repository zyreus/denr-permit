import { defaultPrisma } from '../utils/modulePrisma.js';
import { getEmailStats } from './notificationService.js';
import { resolveCoordinates } from '../utils/geo.js';
import { cached, cacheDelPrefix } from '../utils/cache.js';
import { getPrismaForModule } from '../utils/modulePrisma.js';

export const invalidateDashboardCache = () => cacheDelPrefix('dashboard:');

export const getAdminDashboard = async (districtFilter, module = 'wood') => {
  const cacheKey = `dashboard:admin:${module}:${districtFilter || 'all'}`;
  return cached(cacheKey, 60_000, () => buildAdminDashboard(districtFilter, module));
};

const buildAdminDashboard = async (districtFilter, module = 'wood') => {
  const prisma = getPrismaForModule(module);
  const permitWhere = districtFilter ? { district: districtFilter } : {};

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [
    totalPermits,
    activePermits,
    expiredPermits,
    expiringSoon,
    renewedPermits,
    cancelledPermits,
    permitTypes,
    municipalityStats,
    recentExpiring,
    recentActivity,
    emailStats,
    mapPermits,
  ] = await Promise.all([
    prisma.permit.count({ where: permitWhere }),
    prisma.permit.count({ where: { ...permitWhere, status: 'ACTIVE' } }),
    prisma.permit.count({ where: { ...permitWhere, status: 'EXPIRED' } }),
    prisma.permit.count({ where: { ...permitWhere, status: 'EXPIRING_SOON' } }),
    prisma.permit.count({ where: { ...permitWhere, status: 'RENEWED' } }),
    prisma.permit.count({ where: { ...permitWhere, status: 'CANCELLED' } }),
    prisma.permit.groupBy({ by: ['typeLd'], where: permitWhere, _count: true }),
    prisma.permit.groupBy({
      by: ['muniCity'],
      where: permitWhere,
      _count: true,
      orderBy: { _count: { muniCity: 'desc' } },
      take: 10,
    }),
    prisma.permit.findMany({
      where: {
        ...permitWhere,
        status: { in: ['EXPIRING_SOON', 'EXPIRED', 'ACTIVE'] },
        dateExpy: { not: null },
      },
      orderBy: { dateExpy: 'asc' },
      take: 8,
      select: {
        id: true,
        permNo: true,
        permHoldr: true,
        muniCity: true,
        dateExpy: true,
        status: true,
        user: { select: { email: true } },
      },
    }),
    prisma.auditLog.findMany({
      where: {
        action: {
          in: [
            'CREATE_PERMIT',
            'UPDATE_PERMIT',
            'RENEW_PERMIT',
            'UPLOAD_PHOTO',
            'DELETE_PHOTO',
          ],
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        action: true,
        details: true,
        createdAt: true,
        user: { select: { fullname: true } },
      },
    }),
    getEmailStats(districtFilter),
    prisma.permit.findMany({
      where: permitWhere,
      select: {
        id: true,
        permNo: true,
        status: true,
        latitude: true,
        longitude: true,
        northings: true,
        eastings: true,
        muniCity: true,
      },
      take: 100,
    }),
  ]);

  const mapMarkers = mapPermits
    .map((p) => {
      if (p.latitude != null && p.longitude != null) {
        return {
          id: p.id,
          permNo: p.permNo,
          status: p.status,
          latitude: p.latitude,
          longitude: p.longitude,
          muniCity: p.muniCity,
        };
      }
      const coords = resolveCoordinates(p.northings, p.eastings);
      if (!coords) return null;
      return {
        id: p.id,
        permNo: p.permNo,
        status: p.status,
        latitude: coords.latitude,
        longitude: coords.longitude,
        muniCity: p.muniCity,
      };
    })
    .filter(Boolean)
    .slice(0, 50);

  const activityLabels = {
    CREATE_PERMIT: 'Permit Created',
    UPDATE_PERMIT: 'Permit Updated',
    RENEW_PERMIT: 'Permit Renewed',
    UPLOAD_PHOTO: 'Photo Uploaded',
    DELETE_PHOTO: 'Photo Deleted',
  };

  const emailActivities = (emailStats.recentEmailActivity || []).slice(0, 5).map((log) => ({
    id: `email-${log.id}`,
    action: 'EMAIL_REMINDER',
    label: 'Email Reminder Sent',
    userName: log.email,
    createdAt: log.sentAt,
    details: log.permit?.permNo || log.subject,
  }));

  const activities = [
    ...recentActivity.map((a) => ({
      id: a.id,
      action: a.action,
      label: activityLabels[a.action] || a.action.replace(/_/g, ' '),
      userName: a.user?.fullname || 'System',
      createdAt: a.createdAt,
      details: a.details,
    })),
    ...emailActivities,
  ]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 10);

  return {
    cards: {
      totalPermits,
      activePermits,
      expiredPermits,
      expiringSoon,
      renewedPermits,
      cancelledPermits,
    },
    charts: {
      permitTypes: permitTypes
        .filter((t) => t.typeLd)
        .map((t) => ({ label: t.typeLd, count: t._count })),
      permitStatus: [
        { label: 'ACTIVE', count: activePermits },
        { label: 'EXPIRING_SOON', count: expiringSoon },
        { label: 'EXPIRED', count: expiredPermits },
        { label: 'RENEWED', count: renewedPermits },
        { label: 'CANCELLED', count: cancelledPermits },
      ].filter((s) => s.count > 0 || ['ACTIVE', 'EXPIRING_SOON', 'EXPIRED'].includes(s.label)),
      municipalities: municipalityStats
        .filter((m) => m.muniCity)
        .map((m) => ({ label: m.muniCity, count: m._count })),
    },
    recentExpiring,
    upcomingExpirations: recentExpiring
      .filter((p) => p.status === 'EXPIRING_SOON' || (p.dateExpy && new Date(p.dateExpy) >= today))
      .slice(0, 5),
    recentEmailActivity: (emailStats.recentEmailActivity || []).slice(0, 5),
    recentActivities: activities,
    mapMarkers,
  };
};

export const getClientDashboard = async (userId, module = 'wood') => {
  const prisma = getPrismaForModule(module);
  const [permits, recentNotifications, unreadCount] = await Promise.all([
    prisma.permit.findMany({
      where: { userId },
      include: {
        renewalHistory: { orderBy: { renewedAt: 'desc' }, take: 5 },
        notificationLogs: { orderBy: { sentAt: 'desc' }, take: 10 },
      },
      orderBy: { dateExpy: 'asc' },
    }),
    prisma.notification.findMany({
      where: { userId },
      include: {
        permit: { select: { id: true, permNo: true, dateExpy: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
    prisma.notification.count({ where: { userId, isRead: false } }),
  ]);

  return { permits, recentNotifications, unreadCount };
};

export const getNotifications = async (user, limit = 20, module = 'wood') => {
  const prisma = getPrismaForModule(module);
  if (user.role === 'CLIENT') {
    const permits = await prisma.permit.findMany({
      where: { userId: user.id },
      select: { id: true },
    });
    const permitIds = permits.map((p) => p.id);
    return prisma.notificationLog.findMany({
      where: { permitId: { in: permitIds } },
      include: { permit: { select: { permNo: true } } },
      orderBy: { sentAt: 'desc' },
      take: limit,
    });
  }

  return prisma.notificationLog.findMany({
    include: { permit: { select: { permNo: true, permHoldr: true } } },
    orderBy: { sentAt: 'desc' },
    take: limit,
  }).then((logs) => logs.map((log) => ({
    id: log.id,
    permitNumber: log.permit?.permNo,
    permitHolder: log.permitHolder || log.permit?.permHoldr,
    email: log.email,
    subject: log.subject,
    status: log.status,
    sentAt: log.sentAt,
    notificationType: log.notificationType,
  })));
};

export const getAuditLogs = async (query, module = 'wood') => {
  const prisma = getPrismaForModule(module);
  const { page = 1, limit = 20, action, entityType, entityId } = query;
  const where = {};
  if (action) where.action = action;
  if (entityType) where.entityType = entityType;
  if (entityId) where.entityId = parseInt(entityId, 10);

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: {
        user: { select: { fullname: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (parseInt(page, 10) - 1) * parseInt(limit, 10),
      take: parseInt(limit, 10),
    }),
    prisma.auditLog.count({ where }),
  ]);

  return {
    logs,
    pagination: {
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      total,
      totalPages: Math.ceil(total / parseInt(limit, 10)),
    },
  };
};
