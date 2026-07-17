import * as inApp from '../services/inAppNotificationService.js';
import { asyncHandler, sendSuccess, sendPaginated, AppError } from '../utils/response.js';

const requireClient = (req) => {
  if (req.user?.role !== 'CLIENT') throw new AppError('Client access only', 403);
  return req.user.id;
};

/** GET /api/client/notifications */
export const listMine = asyncHandler(async (req, res) => {
  const clientId = requireClient(req);
  const result = await inApp.getClientNotifications(clientId, req.query);
  sendSuccess(res, result);
});

/** GET /api/client/notifications/unread */
export const unreadCount = asyncHandler(async (req, res) => {
  const clientId = requireClient(req);
  const count = await inApp.getUnreadCount(clientId);
  sendSuccess(res, { count });
});

/** PATCH /api/client/notifications/:id/read */
export const markRead = asyncHandler(async (req, res) => {
  const clientId = requireClient(req);
  const note = await inApp.markAsRead(req.params.id, clientId);
  sendSuccess(res, note, 'Marked as read');
});

/** PATCH /api/client/notifications/read-all */
export const markAllRead = asyncHandler(async (req, res) => {
  const clientId = requireClient(req);
  const result = await inApp.markAllAsRead(clientId);
  sendSuccess(res, result, 'All notifications marked as read');
});

/** DELETE /api/client/notifications/:id */
export const removeMine = asyncHandler(async (req, res) => {
  const clientId = requireClient(req);
  await inApp.deleteClientNotification(req.params.id, clientId);
  sendSuccess(res, null, 'Notification deleted');
});

/** Admin list */
export const adminList = asyncHandler(async (req, res) => {
  const result = await inApp.adminListNotifications(req.query, req.districtFilter);
  sendPaginated(res, result.items, result.pagination);
});

/** Admin create / send */
export const adminCreate = asyncHandler(async (req, res) => {
  const result = await inApp.adminCreateNotification(req.body, req.user);
  sendSuccess(res, result, `Sent ${result.count} notification(s)`, 201);
});

/** Admin update */
export const adminUpdate = asyncHandler(async (req, res) => {
  const note = await inApp.adminUpdateNotification(req.params.id, req.body);
  sendSuccess(res, note, 'Notification updated');
});

/** Admin delete */
export const adminDelete = asyncHandler(async (req, res) => {
  await inApp.adminDeleteNotification(req.params.id);
  sendSuccess(res, null, 'Notification deleted');
});
