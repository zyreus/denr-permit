import prisma from '../config/database.js';
import { calculatePermitStatus, parseDate, buildPagination } from '../utils/helpers.js';
import { createAuditLog } from './auditService.js';
import { getEmailReminderStatus } from './notificationService.js';
import { sendEmail, logNotification, getNotificationMessages } from './emailService.js';
import XLSX from 'xlsx';
import QRCode from 'qrcode';
import fs from 'fs';

const buildPermitWhere = (filters, districtFilter) => {
  const where = {};

  if (districtFilter) where.district = districtFilter;

  if (filters.search) {
    where.OR = [
      { permNo: { contains: filters.search } },
      { permHoldr: { contains: filters.search } },
      { proprietor: { contains: filters.search } },
      { muniCity: { contains: filters.search } },
      { district: { contains: filters.search } },
      { typeLd: { contains: filters.search } },
    ];
  }

  if (filters.region) where.region = filters.region;
  if (filters.penro) where.penro = filters.penro;
  if (filters.district) where.district = filters.district;
  if (filters.cenro) where.cenro = filters.cenro;
  if (filters.muniCity) where.muniCity = filters.muniCity;
  if (filters.status) where.status = filters.status;
  if (filters.typeLd) where.typeLd = filters.typeLd;
  if (filters.clientId) where.clientId = parseInt(filters.clientId, 10);

  if (filters.dateIssdFrom || filters.dateIssdTo) {
    where.dateIssd = {};
    if (filters.dateIssdFrom) where.dateIssd.gte = new Date(filters.dateIssdFrom);
    if (filters.dateIssdTo) where.dateIssd.lte = new Date(filters.dateIssdTo);
  }

  if (filters.dateExpyFrom || filters.dateExpyTo) {
    where.dateExpy = {};
    if (filters.dateExpyFrom) where.dateExpy.gte = new Date(filters.dateExpyFrom);
    if (filters.dateExpyTo) where.dateExpy.lte = new Date(filters.dateExpyTo);
  }

  return where;
};

export const getPermits = async (query, districtFilter) => {
  const { page = 1, limit = 10, sortBy = 'createdAt', sortOrder = 'desc', ...filters } = query;
  const where = buildPermitWhere(filters, districtFilter);

  const [permits, total] = await Promise.all([
    prisma.permit.findMany({
      where,
      include: {
        client: { select: { id: true, fullname: true, email: true } },
        notificationLogs: { orderBy: { sentAt: 'desc' }, take: 1 },
      },
      orderBy: { [sortBy]: sortOrder },
      skip: (parseInt(page, 10) - 1) * parseInt(limit, 10),
      take: parseInt(limit, 10),
    }),
    prisma.permit.count({ where }),
  ]);

  const enrichedPermits = permits.map((permit) => {
    const lastLog = permit.notificationLogs?.[0] || null;
    const { notificationLogs, ...rest } = permit;
    return {
      ...rest,
      lastNotificationLog: lastLog,
      emailReminderStatus: getEmailReminderStatus(permit, lastLog),
    };
  });

  return { permits: enrichedPermits, pagination: buildPagination(page, limit, total) };
};

export const getPermitById = async (id, clientId = null) => {
  const where = { id: parseInt(id, 10) };
  if (clientId) where.clientId = clientId;

  const permit = await prisma.permit.findFirst({
    where,
    include: {
      client: { select: { id: true, fullname: true, email: true, contactNumber: true } },
      collections: { orderBy: { collectionDate: 'desc' } },
      renewalHistory: { orderBy: { renewedAt: 'desc' } },
      notificationLogs: { orderBy: { sentAt: 'desc' }, take: 20 },
    },
  });

  if (!permit) throw new Error('Permit not found');
  return permit;
};

export const createPermit = async (data, user, ipAddress) => {
  const status = calculatePermitStatus(parseDate(data.dateExpy));
  const permit = await prisma.permit.create({
    data: {
      ...data,
      dateIssd: parseDate(data.dateIssd),
      dateExpy: parseDate(data.dateExpy),
      status,
      isExpired: status === 'EXPIRED',
      clientId: data.clientId ? parseInt(data.clientId, 10) : null,
    },
    include: { client: true },
  });

  await createAuditLog({
    action: 'CREATE_PERMIT',
    entityType: 'permit',
    entityId: permit.id,
    details: { permNo: permit.permNo },
    ipAddress,
    userId: user.userType === 'admin' ? user.id : null,
  });

  return permit;
};

export const updatePermit = async (id, data, user, ipAddress) => {
  const updateData = { ...data };
  if (data.dateIssd) updateData.dateIssd = parseDate(data.dateIssd);
  if (data.dateExpy) {
    updateData.dateExpy = parseDate(data.dateExpy);
    updateData.status = calculatePermitStatus(updateData.dateExpy);
    updateData.isExpired = updateData.status === 'EXPIRED';
  }
  if (data.clientId !== undefined) {
    updateData.clientId = data.clientId ? parseInt(data.clientId, 10) : null;
  }

  const permit = await prisma.permit.update({
    where: { id: parseInt(id, 10) },
    data: updateData,
    include: { client: true },
  });

  await createAuditLog({
    action: 'UPDATE_PERMIT',
    entityType: 'permit',
    entityId: permit.id,
    ipAddress,
    userId: user.userType === 'admin' ? user.id : null,
  });

  return permit;
};

export const deletePermit = async (id, user, ipAddress) => {
  const permit = await prisma.permit.delete({ where: { id: parseInt(id, 10) } });
  await createAuditLog({
    action: 'DELETE_PERMIT',
    entityType: 'permit',
    entityId: parseInt(id, 10),
    details: { permNo: permit.permNo },
    ipAddress,
    userId: user.userType === 'admin' ? user.id : null,
  });
  return permit;
};

export const bulkDeletePermits = async (ids, user, ipAddress) => {
  const result = await prisma.permit.deleteMany({
    where: { id: { in: ids.map((id) => parseInt(id, 10)) } },
  });
  await createAuditLog({
    action: 'BULK_DELETE',
    details: { count: result.count, ids },
    ipAddress,
    userId: user.id,
  });
  return result;
};

export const renewPermit = async (id, data, user, ipAddress) => {
  const permit = await prisma.permit.findUnique({ where: { id: parseInt(id, 10) } });
  if (!permit) throw new Error('Permit not found');

  const newIssd = parseDate(data.dateIssd);
  const newExpy = parseDate(data.dateExpy);
  const status = calculatePermitStatus(newExpy);

  const [updated, history] = await prisma.$transaction([
    prisma.permit.update({
      where: { id: permit.id },
      data: {
        dateIssd: newIssd,
        dateExpy: newExpy,
        status,
        isExpired: false,
        lastNotification: null,
      },
      include: { client: true },
    }),
    prisma.renewalHistory.create({
      data: {
        permitId: permit.id,
        oldExpiration: permit.dateExpy,
        newExpiration: newExpy,
        renewedBy: user.fullname || user.email,
      },
    }),
  ]);

  await createAuditLog({
    action: 'RENEW_PERMIT',
    entityType: 'permit',
    entityId: permit.id,
    details: { oldExpiration: permit.dateExpy, newExpiration: newExpy },
    ipAddress,
    userId: user.userType === 'admin' ? user.id : null,
  });

  if (updated.client?.email) {
    const msg = getNotificationMessages().RENEWAL;
    const result = await sendEmail({
      to: updated.client.email,
      subject: msg.subject,
      title: msg.title,
      body: msg.body,
      permit: updated,
    });
    await logNotification({
      permitId: permit.id,
      email: updated.client.email,
      permitHolder: updated.permHoldr,
      subject: msg.subject,
      message: msg.body,
      notificationType: 'RENEWAL',
      status: result.success ? 'SENT' : 'FAILED',
    });
  }

  return { permit: updated, history };
};

export const importPermitsFromExcel = async (filePath, user, ipAddress) => {
  const workbook = XLSX.readFile(filePath);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet);

  const columnMap = {
    REGION: 'region', PENRO: 'penro', DISTRICT: 'district', CENRO: 'cenro',
    MUNI_CITY: 'muniCity', PSGC: 'psgc', CAP_DR: 'capDr', DATE_ISSD: 'dateIssd',
    DATE_EXPY: 'dateExpy', PERM_HOLDR: 'permHoldr', NORTHINGS: 'northings',
    EASTINGS: 'eastings', REMARKS: 'remarks', PERM_NO: 'permNo',
    PROPRIETOR: 'proprietor', TYPE_LD: 'typeLd',
  };

  let imported = 0;
  let skipped = 0;
  let errors = [];

  for (let i = 0; i < rows.length; i++) {
    try {
      const row = rows[i];
      const data = {};
      for (const [excelCol, dbField] of Object.entries(columnMap)) {
        if (row[excelCol] !== undefined) data[dbField] = String(row[excelCol]).trim();
      }

      if (!data.permNo) {
        errors.push({ row: i + 2, error: 'Missing permit number' });
        continue;
      }

      const existing = await prisma.permit.findUnique({ where: { permNo: data.permNo } });
      if (existing) {
        skipped++;
        continue;
      }

      const status = calculatePermitStatus(parseDate(data.dateExpy));
      await prisma.permit.create({
        data: {
          ...data,
          dateIssd: parseDate(data.dateIssd),
          dateExpy: parseDate(data.dateExpy),
          status,
          isExpired: status === 'EXPIRED',
        },
      });
      imported++;
    } catch (err) {
      errors.push({ row: i + 2, error: err.message });
    }
  }

  fs.unlinkSync(filePath);

  await createAuditLog({
    action: 'IMPORT_PERMIT',
    details: { imported, skipped, errors: errors.length },
    ipAddress,
    userId: user.id,
  });

  return { imported, skipped, errors, total: rows.length };
};

export const exportPermitsToExcel = async (filters, districtFilter) => {
  const where = buildPermitWhere(filters, districtFilter);
  const permits = await prisma.permit.findMany({
    where,
    include: { client: { select: { fullname: true, email: true } } },
    orderBy: { createdAt: 'desc' },
  });

  const data = permits.map((p) => ({
    REGION: p.region, PENRO: p.penro, DISTRICT: p.district, CENRO: p.cenro,
    MUNI_CITY: p.muniCity, PSGC: p.psgc, CAP_DR: p.capDr,
    DATE_ISSD: p.dateIssd, DATE_EXPY: p.dateExpy, PERM_HOLDR: p.permHoldr,
    NORTHINGS: p.northings, EASTINGS: p.eastings, REMARKS: p.remarks,
    PERM_NO: p.permNo, PROPRIETOR: p.proprietor, TYPE_LD: p.typeLd,
    STATUS: p.status, CLIENT: p.client?.fullname || '',
  }));

  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Permits');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
};

export const generatePermitQR = async (id) => {
  const permit = await prisma.permit.findUnique({ where: { id: parseInt(id, 10) } });
  if (!permit) throw new Error('Permit not found');

  const verifyUrl = `${process.env.CLIENT_URL || 'http://localhost:5173'}/verify/${permit.permNo}`;
  return QRCode.toDataURL(verifyUrl, { width: 300, margin: 2, color: { dark: '#1B5E20' } });
};

export const globalSearch = async (query, districtFilter) => {
  const where = buildPermitWhere({ search: query }, districtFilter);
  return prisma.permit.findMany({
    where,
    take: 20,
    select: {
      id: true, permNo: true, permHoldr: true, proprietor: true,
      muniCity: true, district: true, status: true, dateExpy: true,
    },
  });
};

export const getFilterOptions = async (districtFilter) => {
  const where = districtFilter ? { district: districtFilter } : {};
  const permits = await prisma.permit.findMany({ where, select: {
    region: true, penro: true, district: true, cenro: true, muniCity: true, typeLd: true,
  }});

  const unique = (arr) => [...new Set(arr.filter(Boolean))].sort();
  return {
    regions: unique(permits.map((p) => p.region)),
    penros: unique(permits.map((p) => p.penro)),
    districts: unique(permits.map((p) => p.district)),
    cenros: unique(permits.map((p) => p.cenro)),
    municipalities: unique(permits.map((p) => p.muniCity)),
    landTypes: unique(permits.map((p) => p.typeLd)),
  };
};
