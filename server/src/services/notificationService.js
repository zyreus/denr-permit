import prisma from '../config/database.js';
import { buildPagination, getDaysUntilExpiry } from '../utils/helpers.js';
import {
  sendPermitReminderEmail,
  logNotification,
  buildReminderEmailBody,
  REMINDER_SUBJECT,
  sendEmail,
  getNotificationMessages,
} from './emailService.js';
import { createAuditLog } from './auditService.js';
import {
  createExpirationInAppNotification,
  createInAppNotification,
  mapEmailTypeToInApp,
  buildExpirationMessage,
} from './inAppNotificationService.js';

export const getPermitEmail = (permit) => permit.user?.email;

export const getEmailReminderStatus = (permit, lastLog) => {
  if (lastLog?.status === 'SENT') return 'sent';
  if (permit.status === 'EXPIRING_SOON' || permit.status === 'EXPIRED') return 'needs_reminder';
  return 'not_sent';
};

export const sendManualReminder = async (permitId, user, ipAddress) => {
  const permit = await prisma.permit.findUnique({
    where: { id: parseInt(permitId, 10) },
    include: { user: true },
  });

  if (!permit) throw new Error('Permit not found');

  const email = getPermitEmail(permit);
  if (!email) throw new Error('No email address linked to this permit. Assign a client with an email first.');

  const { text } = buildReminderEmailBody(permit);
  const result = await sendPermitReminderEmail(permit);
  const daysUntil = getDaysUntilExpiry(permit.dateExpy) ?? 0;

  // In-app notification always (even if email fails)
  let inApp = null;
  if (permit.userId) {
    inApp = await createExpirationInAppNotification(
      permit,
      daysUntil,
      user?.fullname || 'Administrator'
    );
  }

  const log = await logNotification({
    permitId: permit.id,
    email,
    permitHolder: permit.permHoldr,
    subject: REMINDER_SUBJECT,
    message: text,
    notificationType: 'MANUAL',
    status: result.success ? 'SENT' : 'FAILED',
  });

  if (result.success) {
    await prisma.permit.update({
      where: { id: permit.id },
      data: { lastNotification: new Date() },
    });
  }

  await createAuditLog({
    action: 'UPDATE_PERMIT',
    entityType: 'notification',
    entityId: permit.id,
    details: { action: 'manual_email', status: log.status, permNo: permit.permNo, inAppId: inApp?.id },
    ipAddress,
    userId: user.id,
  });

  if (!result.success) throw new Error(result.error || 'Failed to send email');

  return { log, permit, inApp };
};

export const getNotificationLogs = async (query, districtFilter) => {
  const { page = 1, limit = 10, search, status } = query;
  const where = {};

  if (status) where.status = status;

  if (districtFilter) {
    where.permit = { district: districtFilter };
  }

  if (search) {
    where.OR = [
      { email: { contains: search } },
      { permitHolder: { contains: search } },
      { subject: { contains: search } },
      { permit: { permNo: { contains: search } } },
      { permit: { permHoldr: { contains: search } } },
    ];
  }

  const [logs, total] = await Promise.all([
    prisma.notificationLog.findMany({
      where,
      include: {
        permit: { select: { permNo: true, permHoldr: true, district: true } },
      },
      orderBy: { sentAt: 'desc' },
      skip: (parseInt(page, 10) - 1) * parseInt(limit, 10),
      take: parseInt(limit, 10),
    }),
    prisma.notificationLog.count({ where }),
  ]);

  return {
    logs: logs.map((log) => ({
      id: log.id,
      permitId: log.permitId,
      permitNumber: log.permit?.permNo,
      permitHolder: log.permitHolder || log.permit?.permHoldr,
      email: log.email,
      subject: log.subject,
      message: log.message,
      status: log.status,
      notificationType: log.notificationType,
      sentAt: log.sentAt,
    })),
    pagination: buildPagination(page, limit, total),
  };
};

export const getEmailStats = async (districtFilter) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const weekEnd = new Date(today);
  weekEnd.setDate(weekEnd.getDate() + 7);

  const permitWhere = districtFilter ? { district: districtFilter } : {};
  const logWhere = districtFilter ? { permit: { district: districtFilter } } : {};

  const [
    emailsSentToday,
    failedEmails,
    pendingEmails,
    expiringThisWeek,
    expiredPermits,
    recentEmailActivity,
  ] = await Promise.all([
    prisma.notificationLog.count({
      where: { ...logWhere, status: 'SENT', sentAt: { gte: today, lt: tomorrow } },
    }),
    prisma.notificationLog.count({ where: { ...logWhere, status: 'FAILED' } }),
    prisma.notificationLog.count({ where: { ...logWhere, status: 'PENDING' } }),
    prisma.permit.count({
      where: {
        ...permitWhere,
        status: { in: ['ACTIVE', 'EXPIRING_SOON'] },
        dateExpy: { gte: today, lte: weekEnd },
      },
    }),
    prisma.permit.count({ where: { ...permitWhere, status: 'EXPIRED' } }),
    prisma.notificationLog.findMany({
      where: logWhere,
      include: { permit: { select: { permNo: true } } },
      orderBy: { sentAt: 'desc' },
      take: 8,
    }),
  ]);

  // Permits needing reminder: expiring soon or expired without recent successful email
  const needsReminderPermits = await prisma.permit.findMany({
    where: {
      ...permitWhere,
      status: { in: ['EXPIRING_SOON', 'EXPIRED'] },
      userId: { not: null },
    },
    select: { id: true },
  });

  let pendingReminders = 0;
  if (needsReminderPermits.length > 0) {
    const ids = needsReminderPermits.map((p) => p.id);
    const recentLogs = await prisma.notificationLog.findMany({
      where: { permitId: { in: ids }, status: 'SENT' },
      orderBy: { sentAt: 'desc' },
      select: { permitId: true, sentAt: true },
    });
    const lastSentByPermit = new Map();
    for (const log of recentLogs) {
      if (!lastSentByPermit.has(log.permitId)) {
        lastSentByPermit.set(log.permitId, log.sentAt);
      }
    }
    const weekMs = 7 * 24 * 60 * 60 * 1000;
    for (const p of needsReminderPermits) {
      const lastSent = lastSentByPermit.get(p.id);
      if (!lastSent || Date.now() - lastSent.getTime() >= weekMs) pendingReminders++;
    }
  }

  return {
    emailsSentToday,
    pendingReminders,
    failedEmails,
    expiringThisWeek,
    expiredPermits,
    recentEmailActivity,
  };
};

export const sendAutomatedReminder = async (permit, notificationType) => {
  const email = getPermitEmail(permit);
  const daysUntil = getDaysUntilExpiry(permit.dateExpy) ?? 0;
  const messages = getNotificationMessages();
  const msg = messages[notificationType] || messages.MANUAL;
  const { text } = notificationType === 'MANUAL' || notificationType === 'GENERAL'
    ? buildReminderEmailBody(permit)
    : { text: msg.body, html: null };
  const bodyText = text || buildReminderEmailBody(permit).text;

  // Always create in-app when client is linked (even without email)
  let inApp = null;
  if (permit.userId) {
    const mapped = mapEmailTypeToInApp(notificationType);
    if (mapped.inAppType === 'EXPIRED_PERMIT' || mapped.inAppType === 'EXPIRATION_REMINDER') {
      inApp = await createExpirationInAppNotification(permit, daysUntil, 'System');
    } else {
      const built = buildExpirationMessage(permit, daysUntil);
      inApp = await createInAppNotification({
        userId: permit.userId,
        permitId: permit.id,
        title: built.title,
        message: built.message,
        type: mapped.inAppType,
        sentBy: 'System',
      });
    }
  }

  if (!email) {
    await logNotification({
      permitId: permit.id,
      email: 'in-app-only',
      permitHolder: permit.permHoldr,
      subject: msg.subject || REMINDER_SUBJECT,
      message: bodyText,
      notificationType,
      status: 'SENT',
    });
    if (permit.userId) {
      await prisma.permit.update({
        where: { id: permit.id },
        data: { lastNotification: new Date() },
      });
    }
    return { success: true, channel: 'in_app', inApp };
  }

  const result = notificationType === 'MANUAL' || notificationType === 'GENERAL'
    ? await sendPermitReminderEmail(permit)
    : await sendEmail({
        to: email,
        subject: msg.subject,
        title: msg.title,
        body: msg.body,
        permit,
      });

  await logNotification({
    permitId: permit.id,
    email,
    permitHolder: permit.permHoldr,
    subject: msg.subject || REMINDER_SUBJECT,
    message: bodyText,
    notificationType,
    status: result.success ? 'SENT' : 'FAILED',
  });

  if (result.success) {
    await prisma.permit.update({
      where: { id: permit.id },
      data: { lastNotification: new Date() },
    });
  }

  return { ...result, inApp, channel: 'email' };
};
