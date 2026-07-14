import prisma from '../config/database.js';
import { getEmailStats } from './notificationService.js';

export const getAdminDashboard = async (districtFilter) => {
  const permitWhere = districtFilter ? { district: districtFilter } : {};
  const collectionWhere = districtFilter ? { permit: { district: districtFilter } } : {};

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const thirtyDays = new Date(today);
  thirtyDays.setDate(thirtyDays.getDate() + 30);

  const [
    totalPermits,
    activePermits,
    expiredPermits,
    expiringSoon,
    todayCollections,
    monthlyCollections,
    totalRevenue,
    permitTypes,
    permitStatus,
    districtStats,
    recentExpired,
    recentCollections,
    recentActivity,
  ] = await Promise.all([
    prisma.permit.count({ where: permitWhere }),
    prisma.permit.count({ where: { ...permitWhere, status: 'ACTIVE' } }),
    prisma.permit.count({ where: { ...permitWhere, status: 'EXPIRED' } }),
    prisma.permit.count({ where: { ...permitWhere, status: 'EXPIRING_SOON' } }),
    prisma.collection.aggregate({
      where: { ...collectionWhere, collectionDate: { gte: today, lt: tomorrow } },
      _sum: { amount: true }, _count: true,
    }),
    prisma.collection.aggregate({
      where: { ...collectionWhere, collectionDate: { gte: monthStart } },
      _sum: { amount: true }, _count: true,
    }),
    prisma.collection.aggregate({ where: collectionWhere, _sum: { amount: true } }),
    prisma.permit.groupBy({ by: ['typeLd'], where: permitWhere, _count: true }),
    prisma.permit.groupBy({ by: ['status'], where: permitWhere, _count: true }),
    prisma.permit.groupBy({ by: ['district'], where: permitWhere, _count: true }),
    prisma.permit.findMany({
      where: { ...permitWhere, status: 'EXPIRED' },
      orderBy: { dateExpy: 'desc' },
      take: 5,
      select: { id: true, permNo: true, permHoldr: true, dateExpy: true, district: true },
    }),
    prisma.collection.findMany({
      where: collectionWhere,
      orderBy: { collectionDate: 'desc' },
      take: 5,
      include: { permit: { select: { permNo: true, permHoldr: true } } },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: { user: { select: { fullname: true } }, client: { select: { fullname: true } } },
    }),
  ]);

  // Monthly collection chart data
  const yearStart = new Date(today.getFullYear(), 0, 1);
  const yearCollections = await prisma.collection.findMany({
    where: { ...collectionWhere, collectionDate: { gte: yearStart } },
    select: { amount: true, collectionDate: true },
  });
  const monthlyChart = Array(12).fill(0);
  yearCollections.forEach((c) => {
    monthlyChart[c.collectionDate.getMonth()] += parseFloat(c.amount);
  });

  const emailStats = await getEmailStats(districtFilter);

  return {
    cards: {
      totalPermits,
      activePermits,
      expiredPermits,
      expiringSoon,
      todayCollections: { count: todayCollections._count, amount: todayCollections._sum.amount || 0 },
      monthlyCollections: { count: monthlyCollections._count, amount: monthlyCollections._sum.amount || 0 },
      totalRevenue: totalRevenue._sum.amount || 0,
      emailsSentToday: emailStats.emailsSentToday,
      pendingReminders: emailStats.pendingReminders,
      failedEmails: emailStats.failedEmails,
      expiringThisWeek: emailStats.expiringThisWeek,
    },
    charts: {
      permitTypes: permitTypes.map((t) => ({ label: t.typeLd || 'Unknown', count: t._count })),
      permitStatus: permitStatus.map((s) => ({ label: s.status, count: s._count })),
      districtStats: districtStats.map((d) => ({ label: d.district || 'Unknown', count: d._count })),
      monthlyCollections: monthlyChart.map((amount, i) => ({
        month: new Date(today.getFullYear(), i).toLocaleString('en', { month: 'short' }),
        amount,
      })),
    },
    recentExpired,
    recentCollections,
    recentActivity,
    recentEmailActivity: emailStats.recentEmailActivity,
  };
};

export const getClientDashboard = async (clientId) => {
  const permits = await prisma.permit.findMany({
    where: { clientId },
    include: {
      renewalHistory: { orderBy: { renewedAt: 'desc' }, take: 5 },
      notificationLogs: { orderBy: { sentAt: 'desc' }, take: 10 },
    },
    orderBy: { dateExpy: 'asc' },
  });

  return { permits };
};

export const getNotifications = async (user, limit = 20) => {
  if (user.role === 'CLIENT') {
    const permits = await prisma.permit.findMany({
      where: { clientId: user.id },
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

export const getAuditLogs = async (query) => {
  const { page = 1, limit = 20, action } = query;
  const where = action ? { action } : {};

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: {
        user: { select: { fullname: true, email: true } },
        client: { select: { fullname: true, email: true } },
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
