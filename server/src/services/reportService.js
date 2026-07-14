import prisma from '../config/database.js';
import XLSX from 'xlsx';

export const getPermitReport = async (filters, districtFilter) => {
  const where = {};
  if (districtFilter) where.district = districtFilter;
  if (filters.district) where.district = filters.district;
  if (filters.region) where.region = filters.region;
  if (filters.status) where.status = filters.status;
  if (filters.muniCity) where.muniCity = filters.muniCity;

  if (filters.dateFrom || filters.dateTo) {
    where.dateIssd = {};
    if (filters.dateFrom) where.dateIssd.gte = new Date(filters.dateFrom);
    if (filters.dateTo) where.dateIssd.lte = new Date(filters.dateTo);
  }

  return prisma.permit.findMany({
    where,
    include: { client: { select: { fullname: true, email: true } } },
    orderBy: { permNo: 'asc' },
  });
};

export const getExpiredReport = async (districtFilter) => {
  const where = { status: 'EXPIRED' };
  if (districtFilter) where.district = districtFilter;
  return prisma.permit.findMany({
    where,
    include: { client: { select: { fullname: true, email: true, contactNumber: true } } },
    orderBy: { dateExpy: 'desc' },
  });
};

export const getExpiringReport = async (districtFilter, days = 30) => {
  const now = new Date();
  const future = new Date();
  future.setDate(future.getDate() + parseInt(days, 10));

  const where = {
    dateExpy: { gte: now, lte: future },
    status: { in: ['ACTIVE', 'EXPIRING_SOON'] },
  };
  if (districtFilter) where.district = districtFilter;

  return prisma.permit.findMany({
    where,
    include: { client: { select: { fullname: true, email: true, contactNumber: true } } },
    orderBy: { dateExpy: 'asc' },
  });
};

export const getDistrictReport = async () => {
  const stats = await prisma.permit.groupBy({
    by: ['district', 'status'],
    _count: true,
  });

  const districts = {};
  stats.forEach((s) => {
    if (!districts[s.district || 'Unknown']) {
      districts[s.district || 'Unknown'] = { total: 0, active: 0, expired: 0, expiringSoon: 0 };
    }
    districts[s.district || 'Unknown'].total += s._count;
    if (s.status === 'ACTIVE') districts[s.district || 'Unknown'].active = s._count;
    if (s.status === 'EXPIRED') districts[s.district || 'Unknown'].expired = s._count;
    if (s.status === 'EXPIRING_SOON') districts[s.district || 'Unknown'].expiringSoon = s._count;
  });

  return Object.entries(districts).map(([district, data]) => ({ district, ...data }));
};

export const getMunicipalityReport = async (district) => {
  const where = district ? { district } : {};
  const stats = await prisma.permit.groupBy({
    by: ['muniCity', 'district'],
    where,
    _count: true,
  });
  return stats.map((s) => ({
    municipality: s.muniCity || 'Unknown',
    district: s.district || 'Unknown',
    count: s._count,
  }));
};

export const getCollectionReport = async (filters, districtFilter) => {
  const where = {};
  if (districtFilter) where.permit = { district: districtFilter };
  if (filters.district) where.permit = { district: filters.district };

  if (filters.dateFrom || filters.dateTo) {
    where.collectionDate = {};
    if (filters.dateFrom) where.collectionDate.gte = new Date(filters.dateFrom);
    if (filters.dateTo) {
      const end = new Date(filters.dateTo);
      end.setHours(23, 59, 59, 999);
      where.collectionDate.lte = end;
    }
  }

  const collections = await prisma.collection.findMany({
    where,
    include: { permit: { select: { permNo: true, permHoldr: true, district: true, muniCity: true } } },
    orderBy: { collectionDate: 'desc' },
  });

  const total = collections.reduce((sum, c) => sum + parseFloat(c.amount), 0);
  return { collections, total, count: collections.length };
};

export const exportReportToExcel = (data, sheetName) => {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
};
