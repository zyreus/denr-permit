import prisma, { runWithModule } from '../config/database.js';
import { calculatePermitStatus, getDaysUntilExpiry } from '../utils/helpers.js';
import { sendAutomatedReminder } from './notificationService.js';
import { invalidateDashboardCache } from './dashboardService.js';

const EXPIRY_THRESHOLDS = [30, 15, 7, 3, 1, 0];
const THRESHOLD_TYPES = {
  30: 'EXPIRY_30_DAYS',
  15: 'EXPIRY_15_DAYS',
  7: 'EXPIRY_7_DAYS',
  3: 'EXPIRY_3_DAYS',
  1: 'EXPIRY_1_DAY',
  0: 'EXPIRY_DAY',
};

/**
 * Batch status updates via updateMany per status bucket instead of per-row updates.
 */
const MODULES = ['wood', 'dealer'];

export const updatePermitStatuses = async () => {
  let updatedTotal = 0;

  await Promise.all(MODULES.map((module) => runWithModule(module, async () => {
    const permits = await prisma.permit.findMany({
      where: { dateExpy: { not: null } },
      select: { id: true, dateExpy: true, status: true, isExpired: true },
    });

    const buckets = {
      ACTIVE: [],
      EXPIRING_SOON: [],
      EXPIRED: [],
      CANCELLED: [],
      RENEWED: [],
    };

    for (const permit of permits) {
      const status = calculatePermitStatus(permit.dateExpy);
      const isExpired = status === 'EXPIRED';
      if (permit.status !== status || permit.isExpired !== isExpired) {
        buckets[status]?.push(permit.id);
      }
    }

    await Promise.all(
      Object.entries(buckets).map(async ([status, ids]) => {
        if (!ids.length) return;
        const result = await prisma.permit.updateMany({
          where: { id: { in: ids } },
          data: { status, isExpired: status === 'EXPIRED' },
        });
        updatedTotal += result.count;
      })
    );
  })));

  if (updatedTotal > 0) invalidateDashboardCache();
  return updatedTotal;
};

export const processExpirationNotifications = async () => {
  let sentTotal = 0;
  let failedTotal = 0;
  let processedTotal = 0;

  await Promise.all(MODULES.map((module) => runWithModule(module, async () => {
    const permits = await prisma.permit.findMany({
      where: { dateExpy: { not: null }, userId: { not: null } },
      select: {
        id: true,
        permNo: true,
        permHoldr: true,
        dateExpy: true,
        status: true,
        userId: true,
        user: { select: { id: true, email: true, fullname: true } },
      },
    });

    const permitIds = permits.map((p) => p.id);
    const existingLogs = permitIds.length
      ? await prisma.notificationLog.findMany({
          where: {
            permitId: { in: permitIds },
            status: 'SENT',
            notificationType: {
              in: [...Object.values(THRESHOLD_TYPES), 'POST_EXPIRY'],
            },
          },
          select: { permitId: true, notificationType: true, sentAt: true },
          orderBy: { sentAt: 'desc' },
        })
      : [];

    const sentTypes = new Set(
      existingLogs
        .filter((l) => l.notificationType !== 'POST_EXPIRY')
        .map((l) => `${l.permitId}:${l.notificationType}`)
    );

    const lastPostExpiry = new Map();
    for (const log of existingLogs) {
      if (log.notificationType !== 'POST_EXPIRY') continue;
      if (!lastPostExpiry.has(log.permitId)) {
        lastPostExpiry.set(log.permitId, log.sentAt);
      }
    }

    for (const permit of permits) {
      const daysUntil = getDaysUntilExpiry(permit.dateExpy);
      processedTotal += 1;

      if (daysUntil >= 0 && EXPIRY_THRESHOLDS.includes(daysUntil)) {
        const notificationType = THRESHOLD_TYPES[daysUntil];
        if (!sentTypes.has(`${permit.id}:${notificationType}`)) {
          const result = await sendAutomatedReminder(permit, notificationType);
          if (result.success) sentTotal++;
          else failedTotal++;
        }
      }

      if (daysUntil < 0) {
        const daysSinceExpiry = Math.abs(daysUntil);
        if (daysSinceExpiry % 7 === 0) {
          const last = lastPostExpiry.get(permit.id);
          const shouldSend = !last
            || Math.floor((Date.now() - last.getTime()) / (1000 * 60 * 60 * 24)) >= 7;
          if (shouldSend) {
            const result = await sendAutomatedReminder(permit, 'POST_EXPIRY');
            if (result.success) sentTotal++;
            else failedTotal++;
          }
        }
      }
    }

    prisma.refreshToken.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    }).catch(() => {});
  })));

  return { sent: sentTotal, failed: failedTotal, processed: processedTotal };
};

export const startCronJobs = () => {
  import('node-cron').then(({ default: cron }) => {
    cron.schedule('0 0 * * *', async () => {
      console.log('[CRON] Running expiration check at midnight...');
      try {
        const updated = await updatePermitStatuses();
        console.log(`[CRON] Updated ${updated} permit statuses`);
        const result = await processExpirationNotifications();
        console.log(`[CRON] Notifications: ${result.sent} sent, ${result.failed} failed`);
      } catch (error) {
        console.error('[CRON] Error:', error.message);
      }
    }, { timezone: 'Asia/Manila' });
    console.log('[CRON] Scheduled daily expiration check at 12:00 AM (Asia/Manila)');
  });
};
