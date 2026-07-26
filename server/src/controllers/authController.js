import * as authService from '../services/authService.js';
import { asyncHandler, sendSuccess, AppError } from '../utils/response.js';
import { resolvePermitModule, sessionModuleFor } from '../utils/permitModule.js';

export const login = asyncHandler(async (req, res) => {
  const { email, password, userType } = req.body;
  // Login is shared by both portals; the database is selected only after the
  // user clicks a permit module.
  const result = await authService.login(email, password, userType, req.ip, null);
  sendSuccess(res, result, 'Login successful');
});

export const refreshToken = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) throw new AppError('Refresh token required', 400);
  const module = resolvePermitModule(req);
  const result = await authService.refreshAccessToken(refreshToken, module);
  sendSuccess(res, result, 'Token refreshed');
});

export const selectPermitModule = asyncHandler(async (req, res) => {
  const { module } = req.body;
  const selected = resolvePermitModule({ ...req, session: null, headers: {}, query: {}, body: { module } });
  if (!selected) throw new AppError('Invalid permit module', 400);
  if (!req.session) throw new AppError('Session unavailable', 500);
  req.session.permit_module = sessionModuleFor(selected);
  req.permitModule = selected;
  sendSuccess(res, { permitModule: selected }, 'Permit module selected');
});

export const logout = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  await authService.logout(refreshToken, req.user, req.ip, req.permitModule);
  sendSuccess(res, null, 'Logged out successfully');
});

export const logoutModule = asyncHandler(async (req, res) => {
  if (req.session) delete req.session.permit_module;
  sendSuccess(res, null, 'Permit module cleared');
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email, userType } = req.body;
  const result = await authService.forgotPassword(email, userType);
  sendSuccess(res, result);
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  const result = await authService.resetPassword(token, password);
  sendSuccess(res, result);
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const result = await authService.changePassword(
    req.user.id, currentPassword, newPassword
  );
  sendSuccess(res, result);
});

export const getProfile = asyncHandler(async (req, res) => {
  const { password, ...profile } = req.user;
  sendSuccess(res, profile);
});

export const updateProfile = asyncHandler(async (req, res) => {
  const prisma = (await import('../config/database.js')).default;
  const { fullname, email, contactNumber, address, profilePicture } = req.body;
  const data = { fullname, email };
  if (contactNumber !== undefined) data.contactNumber = contactNumber;
  if (address !== undefined) data.address = address;
  if (profilePicture !== undefined) data.profilePicture = profilePicture;

  if (req.user.role !== 'CLIENT') {
    delete data.contactNumber;
    delete data.address;
    delete data.profilePicture;
  }

  const updated = await prisma.user.update({ where: { id: req.user.id }, data });

  const { password, ...profile } = updated;
  sendSuccess(res, profile, 'Profile updated');
});
