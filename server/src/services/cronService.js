import prisma from '../config/database.js';
import { calculatePermitStatus, getDaysUntilExpiry } from '../utils/helpers.js';
import { sendAutomatedReminder } from './notificationService.js';

const EXPIRY_THRESHOLDS = [30, 15, 7, 3, 1, 0];
const THRESHOLD_TYPES = {
  30: 'EXPIRY_30_DAYS',
  15: 'EXPIRY_15_DAYS',
  7: 'EXPIRY_7_DAYS',
  3: 'EXPIRY_3_DAYS',
  1: 'EXPIRY_1_DAY',
  0: 'EXPIRY_DAY',
};

export const updatePermitStatuses = async () => {
  const permits = await prisma.permit.findMany({
    where: { dateExpy: { not: null } },
  });

  let updated = 0;
  for (const permit of permits) {
    const status = calculatePermitStatus(permit.dateExpy);
    const isExpired = status === 'EXPIRED';

    if (permit.status !== status || permit.isExpired !== isExpired) {
      await prisma.permit.update({
        where: { id: permit.id },
        data: { status, isExpired },
      });
      updated++;
    }
  }
  return updated;
};

const wasNotificationSent = async (permitId, notificationType) => {
  const existing = await prisma.notificationLog.findFirst({
    where: { permitId, notificationType, status: 'SENT' },
  });
  return !!existing;
};

export const processExpirationNotifications = async () => {
  const permits = await prisma.permit.findMany({
    where: { dateExpy: { not: null } },
    include: { client: true },
  });

  let sent = 0;
  let failed = 0;

  for (const permit of permits) {
    const daysUntil = getDaysUntilExpiry(permit.dateExpy);
    if (!permit.client?.email) continue;

    // Pre-expiration notifications
    if (daysUntil >= 0 && EXPIRY_THRESHOLDS.includes(daysUntil)) {
      const notificationType = THRESHOLD_TYPES[daysUntil];
      const alreadySent = await wasNotificationSent(permit.id, notificationType);
      if (!alreadySent) {
        const result = await sendAutomatedReminder(permit, notificationType);
        if (result.success) sent++;
        else failed++;
      }
    }

    // Post-expiration: every 7 days
    if (daysUntil < 0) {
      const daysSinceExpiry = Math.abs(daysUntil);
      if (daysSinceExpiry % 7 === 0) {
        const lastPostExpiry = await prisma.notificationLog.findFirst({
          where: { permitId: permit.id, notificationType: 'POST_EXPIRY', status: 'SENT' },
          orderBy: { sentAt: 'desc' },
        });

        const shouldSend = !lastPostExpiry ||
          Math.floor((Date.now() - lastPostExpiry.sentAt.getTime()) / (1000 * 60 * 60 * 24)) >= 7;

        if (shouldSend) {
          const result = await sendAutomatedReminder(permit, 'POST_EXPIRY');
          if (result.success) sent++;
          else failed++;
        }
      }
    }
  }

  return { sent, failed, processed: permits.length };
};

export const startCronJobs = () => {
  import('node-cron').then(({ default: cron }) => {
    // Every day at 12:00 AM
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
    });
    console.log('[CRON] Scheduled daily expiration check at 12:00 AM');
  });
};
