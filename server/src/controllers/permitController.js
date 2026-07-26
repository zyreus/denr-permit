import * as permitService from '../services/permitService.js';
import { asyncHandler, sendSuccess, sendPaginated, AppError } from '../utils/response.js';
import { getPrismaForModule } from '../utils/modulePrisma.js';

export const getPermits = asyncHandler(async (req, res) => {
  const result = await permitService.getPermits(req.query, req.districtFilter, req.permitModule || 'wood');
  sendPaginated(res, result.permits, result.pagination);
});

export const getPermit = asyncHandler(async (req, res) => {
  const clientId = req.user.role === 'CLIENT' ? req.user.id : null;
  const permit = await permitService.getPermitById(req.params.id, clientId, req.permitModule || 'wood');
  sendSuccess(res, permit);
});

export const createPermit = asyncHandler(async (req, res) => {
  const permit = await permitService.createPermit(req.body, req.user, req.ip, req.permitModule || 'wood');
  sendSuccess(res, permit, 'Permit created', 201);
});

export const updatePermit = asyncHandler(async (req, res) => {
  const permit = await permitService.updatePermit(req.params.id, req.body, req.user, req.ip, req.permitModule || 'wood');
  sendSuccess(res, permit, 'Permit updated');
});

export const deletePermit = asyncHandler(async (req, res) => {
  await permitService.deletePermit(req.params.id, req.user, req.ip, req.permitModule);
  sendSuccess(res, null, 'Permit deleted');
});

export const bulkDelete = asyncHandler(async (req, res) => {
  const { ids } = req.body;
  if (!ids?.length) throw new AppError('No permit IDs provided', 400);
  const result = await permitService.bulkDeletePermits(ids, req.user, req.ip, req.permitModule);
  sendSuccess(res, result, `${result.count} permits deleted`);
});

export const renewPermit = asyncHandler(async (req, res) => {
  const result = await permitService.renewPermit(req.params.id, req.body, req.user, req.ip, req.permitModule);
  sendSuccess(res, result, 'Permit renewed');
});

export const importExcel = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('No file uploaded', 400);
  const result = await permitService.importPermitsFromExcel(req.file.path, req.user, req.ip, req.permitModule);
  sendSuccess(res, result, 'Import completed');
});

export const exportExcel = asyncHandler(async (req, res) => {
  const buffer = await permitService.exportPermitsToExcel(req.query, req.districtFilter, req.permitModule);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename=permits.xlsx');
  res.send(buffer);
});

export const generateQR = asyncHandler(async (req, res) => {
  const qr = await permitService.generatePermitQR(req.params.id, req.permitModule);
  sendSuccess(res, { qrCode: qr });
});

export const globalSearch = asyncHandler(async (req, res) => {
  const { q } = req.query;
  if (!q) throw new AppError('Search query required', 400);
  const results = await permitService.globalSearch(q, req.districtFilter, req.permitModule);
  sendSuccess(res, results);
});

export const getFilterOptions = asyncHandler(async (req, res) => {
  const options = await permitService.getFilterOptions(req.districtFilter, req.permitModule);
  sendSuccess(res, options);
});

export const verifyPermit = asyncHandler(async (req, res) => {
  const prisma = getPrismaForModule(req.permitModule);
  const permit = await prisma.permit.findUnique({
    where: { permNo: req.params.permNo },
    select: {
      permNo: true, permHoldr: true, proprietor: true, dateIssd: true,
      dateExpy: true, status: true, district: true, muniCity: true, typeLd: true,
    },
  });
  if (!permit) throw new AppError('Permit not found', 404);
  sendSuccess(res, permit);
});

export const getRenewalHistory = asyncHandler(async (req, res) => {
  const prisma = getPrismaForModule(req.permitModule);
  const history = await prisma.renewalHistory.findMany({
    where: { permitId: parseInt(req.params.id, 10) },
    orderBy: { renewedAt: 'desc' },
  });
  sendSuccess(res, history);
});

export const sendEmailReminder = asyncHandler(async (req, res) => {
  const notificationService = await import('../services/notificationService.js');
  try {
    const result = await notificationService.sendManualReminder(req.params.id, req.user, req.ip, req.permitModule);
    sendSuccess(res, result, 'Email reminder sent successfully');
  } catch (error) {
    throw new AppError(error.message, 400);
  }
});

export const getTimeline = asyncHandler(async (req, res) => {
  const { getPermitTimeline } = await import('../services/timelineService.js');
  const timeline = await getPermitTimeline(req.params.id, req.permitModule);
  sendSuccess(res, timeline);
});
