import * as dashboardService from '../services/dashboardService.js';
import { asyncHandler, sendSuccess } from '../utils/response.js';

export const getAdminDashboard = asyncHandler(async (req, res) => {
  const data = await dashboardService.getAdminDashboard(req.districtFilter);
  sendSuccess(res, data);
});

export const getClientDashboard = asyncHandler(async (req, res) => {
  const data = await dashboardService.getClientDashboard(req.user.id);
  sendSuccess(res, data);
});

export const getNotifications = asyncHandler(async (req, res) => {
  const notifications = await dashboardService.getNotifications(req.user, req.query.limit);
  sendSuccess(res, notifications);
});

export const getAuditLogs = asyncHandler(async (req, res) => {
  const data = await dashboardService.getAuditLogs(req.query);
  sendSuccess(res, data);
});
