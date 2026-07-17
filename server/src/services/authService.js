import prisma from '../config/database.js';
import { hashPassword, comparePassword } from '../utils/password.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  generateResetToken,
} from '../utils/jwt.js';
import { sanitizeUser } from '../utils/helpers.js';
import { AppError } from '../utils/response.js';
import { createAuditLog } from './auditService.js';
import { sendEmail } from './emailService.js';
import { env } from '../config/env.js';

export const login = async (email, password, userType, ipAddress) => {
  const account = await prisma.user.findUnique({ where: { email } });

  if (!account) {
    throw new AppError(
      userType === 'client'
        ? 'Client account not found. Use the Administrator tab for admin logins.'
        : 'Administrator account not found. Use the Client tab for client logins.',
      401
    );
  }

  const valid = await comparePassword(password, account.password);
  if (!valid) throw new AppError('Invalid email or password', 401);

  const isClientLogin = userType === 'client';
  if (isClientLogin && account.role !== 'CLIENT') {
    throw new AppError('This is an administrator account. Use the Administrator tab.', 401);
  }
  if (!isClientLogin && account.role === 'CLIENT') {
    throw new AppError('This is a client account. Use the Client tab.', 401);
  }
  if (account.status !== 'ACTIVE') {
    throw new AppError(`Account is ${String(account.status || 'inactive').toLowerCase()}. Contact the administrator.`, 403);
  }

  const payload = { id: account.id, email: account.email, role: account.role };
  const accessToken = generateAccessToken(payload);
  const refreshToken = generateRefreshToken(payload);

  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: account.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  const updated = await prisma.user.update({
    where: { id: account.id },
    data: { lastLoginAt: new Date() },
  });

  await createAuditLog({
    action: 'LOGIN',
    details: { email },
    ipAddress,
    userId: account.id,
  });

  return {
    user: sanitizeUser(updated),
    accessToken,
    refreshToken,
    mustChangePassword: updated.mustChangePassword,
  };
};

export const refreshAccessToken = async (token) => {
  const decoded = verifyRefreshToken(token);
  const stored = await prisma.refreshToken.findUnique({ where: { token } });
  if (!stored || stored.expiresAt < new Date()) {
    throw new Error('Invalid refresh token');
  }

  const payload = { id: decoded.id, email: decoded.email, role: decoded.role };
  return { accessToken: generateAccessToken(payload) };
};

export const logout = async (token, user, ipAddress) => {
  if (token) {
    await prisma.refreshToken.deleteMany({ where: { token } }).catch(() => {});
  }
  await createAuditLog({
    action: 'LOGOUT',
    ipAddress,
    userId: user.id,
  });
};

export const forgotPassword = async (email, userType) => {
  const account = await prisma.user.findUnique({ where: { email } });

  if (!account) return { message: 'If the email exists, a reset link has been sent' };

  const token = generateResetToken();
  await prisma.passwordReset.create({
    data: {
      email,
      token,
      userType,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });

  const resetUrl = `${env.CLIENT_URL}/reset-password?token=${token}&type=${userType}`;
  await sendEmail({
    to: email,
    subject: 'DENR Permit System - Password Reset',
    title: 'Password Reset Request',
    body: `<p>You requested a password reset. Click the link below to reset your password:</p><p><a href="${resetUrl}">Reset Password</a></p><p>This link expires in 1 hour.</p>`,
  });

  return { message: 'If the email exists, a reset link has been sent' };
};

export const resetPassword = async (token, password) => {
  const reset = await prisma.passwordReset.findUnique({ where: { token } });
  if (!reset || reset.used || reset.expiresAt < new Date()) {
    throw new Error('Invalid or expired reset token');
  }

  const hashed = await hashPassword(password);
  await prisma.user.update({
    where: { email: reset.email },
    data: { password: hashed, mustChangePassword: false },
  });

  await prisma.passwordReset.update({ where: { id: reset.id }, data: { used: true } });
  return { message: 'Password reset successfully' };
};

export const changePassword = async (userId, currentPassword, newPassword) => {
  const account = await prisma.user.findUnique({ where: { id: userId } });

  const valid = await comparePassword(currentPassword, account.password);
  if (!valid) throw new Error('Current password is incorrect');

  const hashed = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: userId },
    data: { password: hashed, mustChangePassword: false },
  });

  await createAuditLog({
    action: 'CHANGE_PASSWORD',
    userId,
  });

  return { message: 'Password updated successfully' };
};
