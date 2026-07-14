import prisma from '../config/database.js';
import { buildPagination } from '../utils/helpers.js';
import { createAuditLog } from './auditService.js';
import XLSX from 'xlsx';

const buildCollectionWhere = (filters, districtFilter) => {
  const where = {};

  if (filters.permitId) where.permitId = parseInt(filters.permitId, 10);
  if (filters.collector) where.collector = { contains: filters.collector };
  if (filters.orNumber) where.orNumber = { contains: filters.orNumber };

  if (filters.dateFrom || filters.dateTo) {
    where.collectionDate = {};
    if (filters.dateFrom) where.collectionDate.gte = new Date(filters.dateFrom);
    if (filters.dateTo) {
      const end = new Date(filters.dateTo);
      end.setHours(23, 59, 59, 999);
      where.collectionDate.lte = end;
    }
  }

  if (districtFilter) {
    where.permit = { district: districtFilter };
  }

  return where;
};

export const getCollections = async (query, districtFilter) => {
  const { page = 1, limit = 10, sortBy = 'collectionDate', sortOrder = 'desc', ...filters } = query;
  const where = buildCollectionWhere(filters, districtFilter);

  const [collections, total] = await Promise.all([
    prisma.collection.findMany({
      where,
      include: {
        permit: {
          select: { id: true, permNo: true, permHoldr: true, district: true, muniCity: true },
        },
      },
      orderBy: { [sortBy]: sortOrder },
      skip: (parseInt(page, 10) - 1) * parseInt(limit, 10),
      take: parseInt(limit, 10),
    }),
    prisma.collection.count({ where }),
  ]);

  return { collections, pagination: buildPagination(page, limit, total) };
};

export const getCollectionById = async (id) => {
  const collection = await prisma.collection.findUnique({
    where: { id: parseInt(id, 10) },
    include: { permit: true },
  });
  if (!collection) throw new Error('Collection not found');
  return collection;
};

export const createCollection = async (data, user, ipAddress) => {
  const collection = await prisma.collection.create({
    data: {
      ...data,
      permitId: parseInt(data.permitId, 10),
      amount: parseFloat(data.amount),
      collectionDate: new Date(data.collectionDate),
    },
    include: { permit: true },
  });

  await createAuditLog({
    action: 'CREATE_COLLECTION',
    entityType: 'collection',
    entityId: collection.id,
    details: { orNumber: collection.orNumber, amount: collection.amount },
    ipAddress,
    userId: user.userType === 'admin' ? user.id : null,
  });

  return collection;
};

export const updateCollection = async (id, data, user, ipAddress) => {
  const updateData = { ...data };
  if (data.permitId) updateData.permitId = parseInt(data.permitId, 10);
  if (data.amount) updateData.amount = parseFloat(data.amount);
  if (data.collectionDate) updateData.collectionDate = new Date(data.collectionDate);

  const collection = await prisma.collection.update({
    where: { id: parseInt(id, 10) },
    data: updateData,
    include: { permit: true },
  });

  await createAuditLog({
    action: 'UPDATE_COLLECTION',
    entityType: 'collection',
    entityId: collection.id,
    ipAddress,
    userId: user.id,
  });

  return collection;
};

export const deleteCollection = async (id, user, ipAddress) => {
  const collection = await prisma.collection.delete({ where: { id: parseInt(id, 10) } });
  await createAuditLog({
    action: 'DELETE_COLLECTION',
    entityType: 'collection',
    entityId: parseInt(id, 10),
    ipAddress,
    userId: user.id,
  });
  return collection;
};

export const getCollectionStats = async (districtFilter) => {
  const permitWhere = districtFilter ? { district: districtFilter } : {};
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const yearStart = new Date(today.getFullYear(), 0, 1);

  const baseWhere = districtFilter ? { permit: { district: districtFilter } } : {};

  const [todayCollections, monthlyCollections, annualCollections, totalRevenue] = await Promise.all([
    prisma.collection.aggregate({
      where: { ...baseWhere, collectionDate: { gte: today, lt: tomorrow } },
      _sum: { amount: true }, _count: true,
    }),
    prisma.collection.aggregate({
      where: { ...baseWhere, collectionDate: { gte: monthStart } },
      _sum: { amount: true }, _count: true,
    }),
    prisma.collection.aggregate({
      where: { ...baseWhere, collectionDate: { gte: yearStart } },
      _sum: { amount: true }, _count: true,
    }),
    prisma.collection.aggregate({
      where: baseWhere,
      _sum: { amount: true },
    }),
  ]);

  return {
    today: { count: todayCollections._count, amount: todayCollections._sum.amount || 0 },
    monthly: { count: monthlyCollections._count, amount: monthlyCollections._sum.amount || 0 },
    annual: { count: annualCollections._count, amount: annualCollections._sum.amount || 0 },
    totalRevenue: totalRevenue._sum.amount || 0,
  };
};

export const getMonthlyCollectionChart = async (districtFilter, year) => {
  const targetYear = year || new Date().getFullYear();
  const baseWhere = districtFilter ? { permit: { district: districtFilter } } : {};

  const collections = await prisma.collection.findMany({
    where: {
      ...baseWhere,
      collectionDate: {
        gte: new Date(targetYear, 0, 1),
        lt: new Date(targetYear + 1, 0, 1),
      },
    },
    select: { amount: true, collectionDate: true },
  });

  const monthly = Array(12).fill(0);
  collections.forEach((c) => {
    monthly[c.collectionDate.getMonth()] += parseFloat(c.amount);
  });

  return monthly.map((amount, i) => ({
    month: new Date(targetYear, i).toLocaleString('en', { month: 'short' }),
    amount,
  }));
};

export const exportCollectionsToExcel = async (filters, districtFilter) => {
  const where = buildCollectionWhere(filters, districtFilter);
  const collections = await prisma.collection.findMany({
    where,
    include: { permit: { select: { permNo: true, permHoldr: true, district: true } } },
    orderBy: { collectionDate: 'desc' },
  });

  const data = collections.map((c) => ({
    'OR Number': c.orNumber,
    'Permit No': c.permit.permNo,
    'Permit Holder': c.permit.permHoldr,
    'District': c.permit.district,
    'Amount': parseFloat(c.amount),
    'Collection Date': c.collectionDate,
    'Collector': c.collector,
    'Remarks': c.remarks,
  }));

  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Collections');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
};
