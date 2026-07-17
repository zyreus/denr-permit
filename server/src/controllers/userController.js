import prisma from '../config/database.js';
import { asyncHandler, sendSuccess, AppError } from '../utils/response.js';
import { hashPassword } from '../utils/password.js';
import { sanitizeUser } from '../utils/helpers.js';
import { sendPasswordResetByAdmin } from '../services/emailService.js';

const generateTemporaryPassword = () => `DENR@${Math.floor(1000 + Math.random() * 9000)}`;

const userSelect = {
  id: true,
  fullname: true,
  email: true,
  username: true,
  role: true,
  status: true,
  district: true,
  contactNumber: true,
  address: true,
  mustChangePassword: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  permits: { select: { id: true, permNo: true, permHoldr: true, district: true, status: true } },
};

const scopedWhere = (req) => {
  if (req.user.role === 'SUPER_ADMIN') return {};
  return {
    role: 'CLIENT',
    permits: req.user.district ? { some: { district: req.user.district } } : { some: {} },
  };
};

const ensureCanManage = async (req, targetUserId) => {
  const target = await prisma.user.findUnique({
    where: { id: parseInt(targetUserId, 10) },
    include: { permits: { select: { district: true } } },
  });
  if (!target) throw new AppError('User not found', 404);
  if (req.user.role === 'SUPER_ADMIN') return target;
  if (target.role !== 'CLIENT') throw new AppError('District admins cannot manage administrator accounts', 403);
  if (req.user.district && !target.permits.some((p) => p.district === req.user.district)) {
    throw new AppError('User not found', 404);
  }
  return target;
};

export const listUsers = asyncHandler(async (req, res) => {
  const { q, role, status, page = 1, limit = 20 } = req.query;
  const where = scopedWhere(req);
  if (role) where.role = role;
  if (status) where.status = status;
  if (q?.trim()) {
    where.OR = [
      { fullname: { contains: q.trim() } },
      { email: { contains: q.trim() } },
      { username: { contains: q.trim() } },
    ];
  }

  const take = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
  const currentPage = Math.max(parseInt(page, 10) || 1, 1);
  const skip = (currentPage - 1) * take;

  const listSelect = {
    id: true,
    fullname: true,
    email: true,
    username: true,
    role: true,
    status: true,
    district: true,
    contactNumber: true,
    mustChangePassword: true,
    lastLoginAt: true,
    createdAt: true,
    _count: { select: { permits: true } },
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: listSelect,
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    }),
    prisma.user.count({ where }),
  ]);

  sendSuccess(res, {
    users,
    pagination: {
      page: currentPage,
      limit: take,
      total,
      totalPages: Math.ceil(total / take) || 1,
    },
  });
});

export const getUser = asyncHandler(async (req, res) => {
  await ensureCanManage(req, req.params.id);
  const user = await prisma.user.findUnique({
    where: { id: parseInt(req.params.id, 10) },
    select: userSelect,
  });
  sendSuccess(res, user);
});

export const createAdminUser = asyncHandler(async (req, res) => {
  if (req.user.role !== 'SUPER_ADMIN') throw new AppError('Only Super Admin can create administrator accounts', 403);
  const { fullname, email, username, password, role = 'DISTRICT_ADMIN', district, status = 'ACTIVE' } = req.body;
  if (role === 'CLIENT') throw new AppError('Client accounts are created only from Add Permit', 400);
  if (!password) throw new AppError('Password is required', 400);
  const hashed = await hashPassword(password);
  const created = await prisma.user.create({
    data: { fullname, email, username: username || null, password: hashed, role, district, status },
  });
  sendSuccess(res, sanitizeUser(created), 'User created', 201);
});

export const updateUser = asyncHandler(async (req, res) => {
  const target = await ensureCanManage(req, req.params.id);
  const data = {};
  for (const key of ['fullname', 'email', 'username', 'district', 'contactNumber', 'address', 'status']) {
    if (req.body[key] !== undefined) data[key] = req.body[key] || null;
  }
  if (req.user.role !== 'SUPER_ADMIN') {
    delete data.district;
    if (target.role !== 'CLIENT') throw new AppError('Forbidden', 403);
  }
  const updated = await prisma.user.update({
    where: { id: target.id },
    data,
    select: userSelect,
  });
  sendSuccess(res, updated, 'User updated');
});

export const changeRole = asyncHandler(async (req, res) => {
  if (req.user.role !== 'SUPER_ADMIN') throw new AppError('Only Super Admin can change roles', 403);
  const { role } = req.body;
  if (!role) throw new AppError('Role is required', 400);
  const updated = await prisma.user.update({
    where: { id: parseInt(req.params.id, 10) },
    data: { role },
    select: userSelect,
  });
  sendSuccess(res, updated, 'Role updated');
});

export const resetPassword = asyncHandler(async (req, res) => {
  const target = await ensureCanManage(req, req.params.id);
  const tempPassword = generateTemporaryPassword();
  const password = await hashPassword(tempPassword);
  const updated = await prisma.user.update({
    where: { id: target.id },
    data: { password, mustChangePassword: true },
  });
  await sendPasswordResetByAdmin({ fullname: updated.fullname, email: updated.email, password: tempPassword });
  sendSuccess(res, { temporaryPassword: tempPassword }, 'Temporary password generated and emailed');
});

export const deleteUser = asyncHandler(async (req, res) => {
  if (req.user.role !== 'SUPER_ADMIN') throw new AppError('Only Super Admin can delete users', 403);
  const id = parseInt(req.params.id, 10);
  const linkedPermits = await prisma.permit.count({ where: { userId: id } });
  if (linkedPermits > 0) throw new AppError('Cannot delete a user linked to permits. Deactivate the account instead.', 400);
  await prisma.user.delete({ where: { id } });
  sendSuccess(res, null, 'User deleted');
});
