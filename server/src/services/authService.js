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
  let account;
  if (userType === 'client') {
    account = await prisma.client.findUnique({ where: { email } });
  } else {
    account = await prisma.user.findUnique({ where: { email } });
  }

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

  const role = userType === 'client' ? 'CLIENT' : account.role;
  const payload = { id: account.id, email: account.email, role, userType };
  const accessToken = generateAccessToken(payload);
  const refreshToken = generateRefreshToken(payload);

  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: userType === 'admin' ? account.id : null,
      clientId: userType === 'client' ? account.id : null,
      userType,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  await createAuditLog({
    action: 'LOGIN',
    details: { email },
    ipAddress,
    userId: userType === 'admin' ? account.id : null,
    clientId: userType === 'client' ? account.id : null,
  });

  return {
    user: sanitizeUser({ ...account, role }),
    accessToken,
    refreshToken,
  };
};

export const refreshAccessToken = async (token) => {
  const decoded = verifyRefreshToken(token);
  const stored = await prisma.refreshToken.findUnique({ where: { token } });
  if (!stored || stored.expiresAt < new Date()) {
    throw new Error('Invalid refresh token');
  }

  const payload = { id: decoded.id, email: decoded.email, role: decoded.role, userType: decoded.userType };
  return { accessToken: generateAccessToken(payload) };
};

export const logout = async (token, user, ipAddress) => {
  if (token) {
    await prisma.refreshToken.deleteMany({ where: { token } }).catch(() => {});
  }
  await createAuditLog({
    action: 'LOGOUT',
    ipAddress,
    userId: user.userType === 'admin' ? user.id : null,
    clientId: user.userType === 'client' ? user.id : null,
  });
};

export const forgotPassword = async (email, userType) => {
  let account;
  if (userType === 'client') {
    account = await prisma.client.findUnique({ where: { email } });
  } else {
    account = await prisma.user.findUnique({ where: { email } });
  }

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
  if (reset.userType === 'client') {
    await prisma.client.update({ where: { email: reset.email }, data: { password: hashed } });
  } else {
    await prisma.user.update({ where: { email: reset.email }, data: { password: hashed } });
  }

  await prisma.passwordReset.update({ where: { id: reset.id }, data: { used: true } });
  return { message: 'Password reset successfully' };
};

export const changePassword = async (userId, userType, currentPassword, newPassword) => {
  let account;
  if (userType === 'client') {
    account = await prisma.client.findUnique({ where: { id: userId } });
  } else {
    account = await prisma.user.findUnique({ where: { id: userId } });
  }

  const valid = await comparePassword(currentPassword, account.password);
  if (!valid) throw new Error('Current password is incorrect');

  const hashed = await hashPassword(newPassword);
  if (userType === 'client') {
    await prisma.client.update({ where: { id: userId }, data: { password: hashed } });
  } else {
    await prisma.user.update({ where: { id: userId }, data: { password: hashed } });
  }

  await createAuditLog({
    action: 'CHANGE_PASSWORD',
    userId: userType === 'admin' ? userId : null,
    clientId: userType === 'client' ? userId : null,
  });

  return { message: 'Password updated successfully' };
};
