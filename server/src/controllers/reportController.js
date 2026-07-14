import * as reportService from '../services/reportService.js';
import { asyncHandler, sendSuccess } from '../utils/response.js';
import prisma from '../config/database.js';
import { hashPassword } from '../utils/password.js';
import { sanitizeUser } from '../utils/helpers.js';
import { createAuditLog } from '../services/auditService.js';

export const permitReport = asyncHandler(async (req, res) => {
  const data = await reportService.getPermitReport(req.query, req.districtFilter);
  sendSuccess(res, data);
});

export const expiredReport = asyncHandler(async (req, res) => {
  const data = await reportService.getExpiredReport(req.districtFilter);
  sendSuccess(res, data);
});

export const expiringReport = asyncHandler(async (req, res) => {
  const data = await reportService.getExpiringReport(req.districtFilter, req.query.days);
  sendSuccess(res, data);
});

export const districtReport = asyncHandler(async (req, res) => {
  const data = await reportService.getDistrictReport();
  sendSuccess(res, data);
});

export const municipalityReport = asyncHandler(async (req, res) => {
  const data = await reportService.getMunicipalityReport(req.query.district);
  sendSuccess(res, data);
});

export const collectionReport = asyncHandler(async (req, res) => {
  const data = await reportService.getCollectionReport(req.query, req.districtFilter);
  sendSuccess(res, data);
});

export const exportReport = asyncHandler(async (req, res) => {
  const { type } = req.params;
  let data, filename;

  switch (type) {
    case 'permits':
      data = await reportService.getPermitReport(req.query, req.districtFilter);
      filename = 'permit-report.xlsx';
      break;
    case 'expired':
      data = await reportService.getExpiredReport(req.districtFilter);
      filename = 'expired-report.xlsx';
      break;
    case 'expiring':
      data = await reportService.getExpiringReport(req.districtFilter, req.query.days);
      filename = 'expiring-report.xlsx';
      break;
    case 'collections':
      const report = await reportService.getCollectionReport(req.query, req.districtFilter);
      data = report.collections;
      filename = 'collection-report.xlsx';
      break;
    default:
      return res.status(400).json({ success: false, message: 'Invalid report type' });
  }

  const buffer = reportService.exportReportToExcel(data, type);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename=${filename}`);
  res.send(buffer);
});

// User management
export const getUsers = asyncHandler(async (req, res) => {
  const users = await prisma.user.findMany({
    select: { id: true, fullname: true, email: true, role: true, district: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });
  sendSuccess(res, users);
});

export const createUser = asyncHandler(async (req, res) => {
  const { fullname, email, password, role, district } = req.body;
  const hashed = await hashPassword(password);
  const user = await prisma.user.create({
    data: { fullname, email, password: hashed, role, district },
  });
  sendSuccess(res, sanitizeUser(user), 'User created', 201);
});

export const updateUser = asyncHandler(async (req, res) => {
  const data = { ...req.body };
  if (data.password) {
    data.password = await hashPassword(data.password);
  }
  const user = await prisma.user.update({
    where: { id: parseInt(req.params.id, 10) },
    data,
  });
  sendSuccess(res, sanitizeUser(user), 'User updated');
});

export const deleteUser = asyncHandler(async (req, res) => {
  await prisma.user.delete({ where: { id: parseInt(req.params.id, 10) } });
  sendSuccess(res, null, 'User deleted');
});

// Client management
export const getClients = asyncHandler(async (req, res) => {
  const clients = await prisma.client.findMany({
    select: { id: true, fullname: true, email: true, contactNumber: true, address: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });
  sendSuccess(res, clients);
});

export const createClient = asyncHandler(async (req, res) => {
  const { fullname, email, password, contactNumber, address } = req.body;
  const hashed = await hashPassword(password);
  const client = await prisma.client.create({
    data: { fullname, email, password: hashed, contactNumber, address },
  });
  sendSuccess(res, sanitizeUser(client), 'Client created', 201);
});

export const updateClient = asyncHandler(async (req, res) => {
  const data = { ...req.body };
  if (data.password) data.password = await hashPassword(data.password);
  const client = await prisma.client.update({
    where: { id: parseInt(req.params.id, 10) },
    data,
  });
  sendSuccess(res, sanitizeUser(client), 'Client updated');
});

export const deleteClient = asyncHandler(async (req, res) => {
  await prisma.client.delete({ where: { id: parseInt(req.params.id, 10) } });
  sendSuccess(res, null, 'Client deleted');
});
