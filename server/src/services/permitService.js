import { getPrismaForModule } from '../utils/modulePrisma.js';
import { calculatePermitStatus, parseDate, buildPagination } from '../utils/helpers.js';
import { hashPassword } from '../utils/password.js';
import { AppError } from '../utils/response.js';
import { createAuditLog } from './auditService.js';
import { addTimelineEvent } from './timelineService.js';
import { getEmailReminderStatus } from './notificationService.js';
import { sendEmail, logNotification, getNotificationMessages, sendWelcomeEmail } from './emailService.js';
import { createInAppNotification } from './inAppNotificationService.js';
import { cacheDelPrefix } from '../utils/cache.js';
import XLSX from 'xlsx';
import QRCode from 'qrcode';
import fs from 'fs';

const PERMIT_SORT_FIELDS = new Set([
  'createdAt', 'updatedAt', 'permNo', 'permHoldr', 'status',
  'dateIssd', 'dateExpy', 'muniCity', 'district', 'cenro', 'typeLd',
]);

const clampLimit = (limit, max = 100) => Math.min(Math.max(parseInt(limit, 10) || 10, 1), max);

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
  if (filters.userId) where.userId = parseInt(filters.userId, 10);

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

export const getPermits = async (query, districtFilter, module = 'wood') => {
  const prisma = getPrismaForModule(module);
  const { page = 1, limit = 10, sortBy = 'createdAt', sortOrder = 'desc', ...filters } = query;
  const where = buildPermitWhere(filters, districtFilter);
  const safeSortBy = PERMIT_SORT_FIELDS.has(sortBy) ? sortBy : 'createdAt';
  const safeSortOrder = sortOrder === 'asc' ? 'asc' : 'desc';
  const take = clampLimit(limit);
  const skip = (Math.max(parseInt(page, 10) || 1, 1) - 1) * take;

  const [permits, total] = await Promise.all([
    prisma.permit.findMany({
      where,
      select: {
        id: true,
        permNo: true,
        permHoldr: true,
        proprietor: true,
        typeLd: true,
        status: true,
        region: true,
        penro: true,
        district: true,
        cenro: true,
        muniCity: true,
        dateIssd: true,
        dateExpy: true,
        latitude: true,
        longitude: true,
        userId: true,
        createdAt: true,
        updatedAt: true,
        user: { select: { id: true, fullname: true, email: true, username: true, role: true, status: true } },
        notificationLogs: {
          orderBy: { sentAt: 'desc' },
          take: 1,
          select: { id: true, status: true, sentAt: true, notificationType: true },
        },
      },
      orderBy: { [safeSortBy]: safeSortOrder },
      skip,
      take,
    }),
    prisma.permit.count({ where }),
  ]);

  const enrichedPermits = permits.map((permit) => {
    const lastLog = permit.notificationLogs?.[0] || null;
    const { notificationLogs, ...rest } = permit;
    return {
      ...rest,
      client: rest.user,
      lastNotificationLog: lastLog,
      emailReminderStatus: getEmailReminderStatus(permit, lastLog),
    };
  });

  return { permits: enrichedPermits, pagination: buildPagination(page, take, total) };
};

export const getPermitById = async (id, userId = null, module = 'wood') => {
  const prisma = getPrismaForModule(module);
  const where = { id: parseInt(id, 10) };
  if (userId) where.userId = userId;

  const permit = await prisma.permit.findFirst({
    where,
    include: {
      user: { select: { id: true, fullname: true, email: true, username: true, contactNumber: true, role: true, status: true, lastLoginAt: true } },
      collections: { orderBy: { collectionDate: 'desc' } },
      renewalHistory: { orderBy: { renewedAt: 'desc' } },
      notificationLogs: { orderBy: { sentAt: 'desc' }, take: 20 },
    },
  });

  if (!permit) throw new Error('Permit not found');
  return { ...permit, client: permit.user };
};

const generateTemporaryPassword = () => `DENR@${Math.floor(1000 + Math.random() * 9000)}`;

const slugifyUsername = (value) => String(value || '')
  .toLowerCase()
  .trim()
  .replace(/[^a-z0-9]+/g, '.')
  .replace(/^\.+|\.+$/g, '')
  .slice(0, 40);

const generateUniqueUsername = async (prisma, { requested, fullname, email }) => {
  const emailBase = String(email || '').split('@')[0];
  const base = slugifyUsername(requested || fullname || emailBase) || `client${Math.floor(100 + Math.random() * 900)}`;
  let candidate = base;
  let suffix = 1;
  while (await prisma.user.findUnique({ where: { username: candidate } })) {
    candidate = `${base}${suffix}`;
    suffix += 1;
  }
  return candidate;
};

export const createPermit = async (data, user, ipAddress, module = 'wood') => {
  const prisma = getPrismaForModule(module);
  const status = calculatePermitStatus(parseDate(data.dateExpy));
  if (!data.clientEmail) throw new AppError('Client email is required', 400);
  if (!data.contactNumber) throw new AppError('Contact number is required', 400);
  const existingUser = await prisma.user.findUnique({ where: { email: data.clientEmail } });
  if (existingUser) throw new AppError('Client email already exists', 400);

  const tempPassword = generateTemporaryPassword();
  const hashedPassword = await hashPassword(tempPassword);
  const username = await generateUniqueUsername(prisma, {
    requested: data.username,
    fullname: data.permHoldr,
    email: data.clientEmail,
  });

  const createData = {
    region: data.region || null,
    penro: data.penro || null,
    district: data.district || null,
    cenro: data.cenro || null,
    muniCity: data.muniCity || null,
    psgc: data.psgc || null,
    capDr: data.capDr || null,
    permHoldr: data.permHoldr || null,
    northings: data.northings || null,
    eastings: data.eastings || null,
    remarks: data.remarks || null,
    permNo: data.permNo,
    proprietor: data.proprietor || null,
    typeLd: data.typeLd || null,
    dateIssd: parseDate(data.dateIssd),
    dateExpy: parseDate(data.dateExpy),
    status,
    isExpired: status === 'EXPIRED',
  };

  if (data.latitude != null && data.latitude !== '') {
    createData.latitude = parseFloat(data.latitude);
  }
  if (data.longitude != null && data.longitude !== '') {
    createData.longitude = parseFloat(data.longitude);
  }
  if (createData.latitude != null && createData.longitude != null) {
    createData.locationSource = data.locationSource || 'MANUAL';
  }

  const permit = await prisma.$transaction(async (tx) => {
    const clientUser = await tx.user.create({
      data: {
        fullname: data.permHoldr || data.proprietor || data.clientEmail,
        email: data.clientEmail,
        username,
        password: hashedPassword,
        role: 'CLIENT',
        status: 'ACTIVE',
        contactNumber: data.contactNumber,
        mustChangePassword: true,
      },
    });

    return tx.permit.create({
      data: { ...createData, userId: clientUser.id },
      include: { user: true },
    });
  });

  sendWelcomeEmail({
    fullname: permit.user?.fullname || permit.permHoldr,
    email: permit.user?.email,
    password: tempPassword,
  });
  cacheDelPrefix('dashboard:');

  try {
    const { ensurePermitCoordinates } = await import('./mapService.js');
    await ensurePermitCoordinates(permit, { geocode: !(createData.latitude != null) });
  } catch {
    /* non-blocking */
  }

  await createAuditLog({
    action: 'CREATE_PERMIT',
    entityType: 'permit',
    entityId: permit.id,
    details: { permNo: permit.permNo },
    ipAddress,
    userId: user.id,
  });

  await addTimelineEvent({
    permitId: permit.id,
    eventType: 'PERMIT_CREATED',
    title: 'Permit created',
    remarks: permit.permNo,
    user,
  });

  const saved = await prisma.permit.findUnique({
    where: { id: permit.id },
    include: { user: true, photos: true },
  });
  return { ...saved, client: saved.user };
};

export const updatePermit = async (id, data, user, ipAddress, module = 'wood') => {
  const prisma = getPrismaForModule(module);
  const allowed = [
    'region', 'penro', 'district', 'cenro', 'muniCity', 'psgc', 'capDr',
    'permHoldr', 'northings', 'eastings', 'remarks', 'permNo', 'proprietor', 'typeLd',
    'locationSource',
  ];
  const updateData = {};
  for (const key of allowed) {
    if (data[key] !== undefined) updateData[key] = data[key];
  }

  if (data.latitude !== undefined && data.latitude !== '' && data.latitude != null) {
    updateData.latitude = parseFloat(data.latitude);
  }
  if (data.longitude !== undefined && data.longitude !== '' && data.longitude != null) {
    updateData.longitude = parseFloat(data.longitude);
  }
  if (data.latitude === null) updateData.latitude = null;
  if (data.longitude === null) updateData.longitude = null;

  if (data.dateIssd !== undefined) updateData.dateIssd = parseDate(data.dateIssd);
  if (data.dateExpy !== undefined) {
    updateData.dateExpy = parseDate(data.dateExpy);
    updateData.status = calculatePermitStatus(updateData.dateExpy);
    updateData.isExpired = updateData.status === 'EXPIRED';
  }
  if (data.userId !== undefined) updateData.userId = data.userId ? parseInt(data.userId, 10) : null;

  const existing = await prisma.permit.findUnique({
    where: { id: parseInt(id, 10) },
    select: { id: true, userId: true },
  });
  if (!existing) throw new AppError('Permit not found', 404);

  // Update linked user credentials when username is provided
  const username = typeof data.username === 'string' ? data.username.trim() : '';
  const password = typeof data.password === 'string' ? data.password : '';
  if (username && existing.userId) {
    const userData = { username };
    if (password) {
      userData.password = await hashPassword(password);
      userData.mustChangePassword = false;
    }

    const taken = await prisma.user.findFirst({
      where: {
        username,
        NOT: { id: existing.userId },
      },
      select: { id: true },
    });
    if (taken) throw new AppError('Username is already taken', 400);

    await prisma.user.update({
      where: { id: existing.userId },
      data: userData,
    });
  }

  const permit = await prisma.permit.update({
    where: { id: parseInt(id, 10) },
    data: updateData,
    include: {
      user: {
        select: {
          id: true, fullname: true, email: true, username: true,
          contactNumber: true, role: true, status: true, lastLoginAt: true,
        },
      },
    },
  });

  if (updateData.northings !== undefined || updateData.eastings !== undefined
    || updateData.latitude !== undefined || updateData.longitude !== undefined) {
    if (updateData.latitude === undefined && updateData.longitude === undefined
      && (updateData.northings !== undefined || updateData.eastings !== undefined)) {
      await prisma.permit.update({
        where: { id: permit.id },
        data: { latitude: null, longitude: null, locationSource: null },
      });
    }
    try {
      const { ensurePermitCoordinates } = await import('./mapService.js');
      const refreshed = await prisma.permit.findUnique({ where: { id: permit.id } });
      await ensurePermitCoordinates(
        refreshed,
        { geocode: false }
      );
      await addTimelineEvent({
        permitId: permit.id,
        eventType: 'LOCATION_UPDATED',
        title: 'Permit location updated',
        user,
      });
    } catch {
      /* non-blocking */
    }
  }

  await createAuditLog({
    action: 'UPDATE_PERMIT',
    entityType: 'permit',
    entityId: permit.id,
    ipAddress,
    userId: user.id,
  });

  await addTimelineEvent({
    permitId: permit.id,
    eventType: 'PERMIT_UPDATED',
    title: 'Permit updated',
    user,
  });

  cacheDelPrefix('dashboard:');

  const saved = await prisma.permit.findUnique({
    where: { id: permit.id },
    include: {
      user: {
        select: {
          id: true, fullname: true, email: true, username: true,
          contactNumber: true, role: true, status: true, lastLoginAt: true,
        },
      },
      photos: true,
    },
  });
  return { ...saved, client: saved.user };
};

export const deletePermit = async (id, user, ipAddress, module = 'wood') => {
  const prisma = getPrismaForModule(module);
  const permit = await prisma.permit.delete({ where: { id: parseInt(id, 10) } });
  await createAuditLog({
    action: 'DELETE_PERMIT',
    entityType: 'permit',
    entityId: parseInt(id, 10),
    details: { permNo: permit.permNo },
    ipAddress,
    userId: user.id,
  });
  cacheDelPrefix('dashboard:');
  return permit;
};

export const bulkDeletePermits = async (ids, user, ipAddress, module = 'wood') => {
  const prisma = getPrismaForModule(module);
  const result = await prisma.permit.deleteMany({
    where: { id: { in: ids.map((id) => parseInt(id, 10)) } },
  });
  await createAuditLog({
    action: 'BULK_DELETE',
    details: { count: result.count, ids },
    ipAddress,
    userId: user.id,
  });
  cacheDelPrefix('dashboard:');
  return result;
};

export const renewPermit = async (id, data, user, ipAddress, module = 'wood') => {
  const prisma = getPrismaForModule(module);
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
      include: { user: true },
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
    userId: user.id,
  });

  if (updated.userId) {
    await createInAppNotification({
      userId: updated.userId,
      permitId: permit.id,
      title: 'Permit Renewed',
      message: `Dear ${updated.permHoldr || 'Permit Holder'},\n\nYour permit ${updated.permNo} has been successfully renewed.\n\nNew expiration date: ${newExpy ? new Date(newExpy).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' }) : 'N/A'}.\n\nThank you.`,
      type: 'RENEWAL_APPROVED',
      sentBy: user.fullname || 'Administrator',
    });
  }

  if (updated.user?.email) {
    const msg = getNotificationMessages().RENEWAL;
    const result = await sendEmail({
      to: updated.user.email,
      subject: msg.subject,
      title: msg.title,
      body: msg.body,
      permit: updated,
    });
    await logNotification({
      permitId: permit.id,
      email: updated.user.email,
      permitHolder: updated.permHoldr,
      subject: msg.subject,
      message: msg.body,
      notificationType: 'RENEWAL',
      status: result.success ? 'SENT' : 'FAILED',
    });
  }

  return { permit: updated, history };
};

export const importPermitsFromExcel = async (filePath, user, ipAddress, module = 'wood') => {
  const prisma = getPrismaForModule(module);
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

export const exportPermitsToExcel = async (filters, districtFilter, module = 'wood') => {
  const prisma = getPrismaForModule(module);
  const where = buildPermitWhere(filters, districtFilter);
  const permits = await prisma.permit.findMany({
    where,
    include: { user: { select: { fullname: true, email: true } } },
    orderBy: { createdAt: 'desc' },
  });

  const data = permits.map((p) => ({
    REGION: p.region, PENRO: p.penro, DISTRICT: p.district, CENRO: p.cenro,
    MUNI_CITY: p.muniCity, PSGC: p.psgc, CAP_DR: p.capDr,
    DATE_ISSD: p.dateIssd, DATE_EXPY: p.dateExpy, PERM_HOLDR: p.permHoldr,
    NORTHINGS: p.northings, EASTINGS: p.eastings, REMARKS: p.remarks,
    PERM_NO: p.permNo, PROPRIETOR: p.proprietor, TYPE_LD: p.typeLd,
    STATUS: p.status, CLIENT: p.user?.fullname || '',
  }));

  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Permits');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
};

export const generatePermitQR = async (id, module = 'wood') => {
  const prisma = getPrismaForModule(module);
  const permit = await prisma.permit.findUnique({ where: { id: parseInt(id, 10) } });
  if (!permit) throw new Error('Permit not found');

  const verifyUrl = `${process.env.CLIENT_URL || 'http://localhost:5173'}/verify/${permit.permNo}`;
  return QRCode.toDataURL(verifyUrl, { width: 300, margin: 2, color: { dark: '#1B5E20' } });
};

export const globalSearch = async (query, districtFilter, module = 'wood') => {
  const prisma = getPrismaForModule(module);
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

export const getFilterOptions = async (districtFilter, module = 'wood') => {
  const prisma = getPrismaForModule(module);
  const where = districtFilter ? { district: districtFilter } : {};

  const [regions, penros, districts, cenros, municipalities, landTypes] = await Promise.all([
    prisma.permit.findMany({ where, distinct: ['region'], select: { region: true }, orderBy: { region: 'asc' } }),
    prisma.permit.findMany({ where, distinct: ['penro'], select: { penro: true }, orderBy: { penro: 'asc' } }),
    prisma.permit.findMany({ where, distinct: ['district'], select: { district: true }, orderBy: { district: 'asc' } }),
    prisma.permit.findMany({ where, distinct: ['cenro'], select: { cenro: true }, orderBy: { cenro: 'asc' } }),
    prisma.permit.findMany({ where, distinct: ['muniCity'], select: { muniCity: true }, orderBy: { muniCity: 'asc' } }),
    prisma.permit.findMany({ where, distinct: ['typeLd'], select: { typeLd: true }, orderBy: { typeLd: 'asc' } }),
  ]);

  const pick = (rows, key) => rows.map((r) => r[key]).filter(Boolean);

  return {
    regions: pick(regions, 'region'),
    penros: pick(penros, 'penro'),
    districts: pick(districts, 'district'),
    cenros: pick(cenros, 'cenro'),
    municipalities: pick(municipalities, 'muniCity'),
    landTypes: pick(landTypes, 'typeLd'),
  };
};
