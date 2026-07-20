import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  userType: z.enum(['admin', 'client']).default('admin'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email address'),
  userType: z.enum(['admin', 'client']).default('admin'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

export const userSchema = z.object({
  fullname: z.string().min(2, 'Full name is required'),
  email: z.string().email('Invalid email'),
  username: z.string().optional().nullable(),
  password: z.string().min(6).optional(),
  role: z.enum(['SUPER_ADMIN', 'DISTRICT_ADMIN', 'CLIENT', 'INSPECTOR', 'VIEWER']).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED', 'LOCKED']).optional(),
  district: z.string().optional().nullable(),
  contactNumber: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
});

export const clientSchema = z.object({
  fullname: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6).optional(),
  contactNumber: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
});

export const permitSchema = z.object({
  region: z.string().optional().nullable(),
  penro: z.string().optional().nullable(),
  district: z.string().optional().nullable(),
  cenro: z.string().optional().nullable(),
  muniCity: z.string().optional().nullable(),
  psgc: z.string().optional().nullable(),
  capDr: z.string().optional().nullable(),
  dateIssd: z.string().optional().nullable(),
  dateExpy: z.string().optional().nullable(),
  permHoldr: z.string().optional().nullable(),
  northings: z.string().optional().nullable(),
  eastings: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
  permNo: z.string().min(1, 'Permit number is required'),
  proprietor: z.string().optional().nullable(),
  typeLd: z.string().optional().nullable(),
  userId: z.number().optional().nullable(),
  clientEmail: z.string().email('Client email is required').optional(),
  contactNumber: z.string().optional().nullable(),
  username: z.string().optional().nullable(),
  password: z.preprocess(
    (v) => (v === '' || v == null ? undefined : v),
    z.string().min(8, 'Password must be at least 8 characters').max(100, 'Password must be at most 100 characters').optional()
  ),
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable(),
  locationSource: z.string().optional().nullable(),
});

export const collectionSchema = z.object({
  permitId: z.number({ required_error: 'Permit is required' }),
  orNumber: z.string().min(1, 'OR number is required'),
  amount: z.number().positive('Amount must be positive'),
  collectionDate: z.string().min(1, 'Collection date is required'),
  collector: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
});

export const renewPermitSchema = z.object({
  dateIssd: z.string().min(1, 'Issue date is required'),
  dateExpy: z.string().min(1, 'Expiration date is required'),
});

export const validate = (schema) => (req, res, next) => {
  try {
    req.body = schema.parse(req.body);
    next();
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: error.errors.map((e) => ({ field: e.path.join('.'), message: e.message })),
      });
    }
    next(error);
  }
};
