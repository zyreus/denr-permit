import * as notificationService from '../services/notificationService.js';
import { asyncHandler, sendSuccess, sendPaginated, AppError } from '../utils/response.js';

export const sendEmailReminder = asyncHandler(async (req, res) => {
  try {
    const result = await notificationService.sendManualReminder(req.params.id, req.user, req.ip);
    sendSuccess(res, result, 'Email reminder sent successfully');
  } catch (error) {
    throw new AppError(error.message, 400);
  }
});

export const getLogs = asyncHandler(async (req, res) => {
  const result = await notificationService.getNotificationLogs(req.query, req.districtFilter);
  sendPaginated(res, result.logs, result.pagination);
});

export const getStats = asyncHandler(async (req, res) => {
  const stats = await notificationService.getEmailStats(req.districtFilter);
  sendSuccess(res, stats);
});
