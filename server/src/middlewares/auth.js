import { verifyAccessToken } from '../utils/jwt.js';
import { AppError } from '../utils/response.js';
import prisma from '../config/database.js';
import { resolvePermitModule } from '../utils/permitModule.js';

export const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new AppError('Access token required', 401);
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessToken(token);

    req.permitModule = resolvePermitModule(req);
    if (!req.permitModule) throw new AppError('Select a permit module first', 403);

    const user = await prisma.user.findUnique({ where: { id: decoded.id } });
    if (!user) throw new AppError('User not found', 401);
    if (user.status !== 'ACTIVE') throw new AppError('Account is not active', 403);
    req.user = { ...user, userType: user.role === 'CLIENT' ? 'client' : 'admin' };
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return next(new AppError('Invalid or expired token', 401));
    }
    next(error);
  }
};

export const authorize = (...roles) => (req, res, next) => {
  if (!req.user) return next(new AppError('Unauthorized', 401));
  if (!roles.includes(req.user.role)) {
    return next(new AppError('Forbidden: insufficient permissions', 403));
  }
  next();
};

export const districtFilter = (req, res, next) => {
  if (req.user.role === 'DISTRICT_ADMIN' && req.user.district) {
    req.districtFilter = req.user.district;
  }
  next();
};

export const clientOwnPermit = async (req, res, next) => {
  if (req.user.role !== 'CLIENT') return next();
  const permitId = parseInt(req.params.id || req.body.permitId, 10);
  if (!permitId) return next();

  const permit = await prisma.permit.findFirst({
    where: { id: permitId, userId: req.user.id },
  });
  if (!permit) return next(new AppError('Permit not found or access denied', 403));
  next();
};
