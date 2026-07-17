import * as authService from '../services/authService.js';
import { asyncHandler, sendSuccess, AppError } from '../utils/response.js';

export const login = asyncHandler(async (req, res) => {
  const { email, password, userType } = req.body;
  const result = await authService.login(email, password, userType, req.ip);
  sendSuccess(res, result, 'Login successful');
});

export const refreshToken = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) throw new AppError('Refresh token required', 400);
  const result = await authService.refreshAccessToken(refreshToken);
  sendSuccess(res, result, 'Token refreshed');
});

export const logout = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  await authService.logout(refreshToken, req.user, req.ip);
  sendSuccess(res, null, 'Logged out successfully');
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
