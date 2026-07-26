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
import { getPrismaForModule } from '../utils/modulePrisma.js';

const findUserByEmail = async (email, module = null) => {
  if (module) {
    const client = getPrismaForModule(module);
    const user = await client.user.findUnique({ where: { email } });
    return { user, module };
  }

  const woodClient = getPrismaForModule('wood');
  const dealerClient = getPrismaForModule('dealer');

  const user = await woodClient.user.findUnique({ where: { email } });
  if (user) return { user, module: 'wood' };

  const dealerUser = await dealerClient.user.findUnique({ where: { email } });
  if (dealerUser) return { user: dealerUser, module: 'dealer' };

  return { user: null, module: null };
};

export const login = async (email, password, userType, ipAddress, module = null) => {
  const { user: account, module: resolvedModule } = await findUserByEmail(email, module);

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

  const authClient = getPrismaForModule(resolvedModule || module || 'wood');
  await authClient.refreshToken.create({
    data: {
      token: refreshToken,
      userId: account.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  const updated = await authClient.user.update({
    where: { id: account.id },
    data: { lastLoginAt: new Date() },
  });

  await createAuditLog({
    action: 'LOGIN',
    details: { email },
    ipAddress,
    userId: account.id,
    module: resolvedModule || module || 'wood',
  });

  return {
    user: sanitizeUser(updated),
    accessToken,
    refreshToken,
    mustChangePassword: updated.mustChangePassword,
    permitModule: resolvedModule || module || 'wood',
  };
};

export const refreshAccessToken = async (token, module = null) => {
  const decoded = verifyRefreshToken(token);
  const authClient = module ? getPrismaForModule(module) : null;

  const stored = authClient
    ? await authClient.refreshToken.findUnique({ where: { token } })
    : await getPrismaForModule('wood').refreshToken.findUnique({ where: { token } })
      || await getPrismaForModule('dealer').refreshToken.findUnique({ where: { token } });

  if (!stored || stored.expiresAt < new Date()) {
    throw new Error('Invalid refresh token');
  }

  const payload = { id: decoded.id, email: decoded.email, role: decoded.role };
  return { accessToken: generateAccessToken(payload) };
};

export const logout = async (token, user, ipAddress, module = 'wood') => {
  const authClient = getPrismaForModule(module);
  if (token) {
    await authClient.refreshToken.deleteMany({ where: { token } }).catch(() => {});
  }
  await createAuditLog({
    action: 'LOGOUT',
    ipAddress,
    userId: user.id,
    module,
  });
};

export const forgotPassword = async (email, userType, module = null) => {
  const { user: account } = await findUserByEmail(email, module);

  if (!account) return { message: 'If the email exists, a reset link has been sent' };

  const token = generateResetToken();
  await getPrismaForModule(module || (account.role ? module : 'wood')).passwordReset.create({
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

export const resetPassword = async (token, password, module = null) => {
  const client = module ? getPrismaForModule(module) : getPrismaForModule('wood');
  let reset = await client.passwordReset.findUnique({ where: { token } });
  if (!reset) {
    const otherClient = client === getPrismaForModule('wood') ? getPrismaForModule('dealer') : getPrismaForModule('wood');
    reset = await otherClient.passwordReset.findUnique({ where: { token } });
    if (reset) {
      client = otherClient;
    }
  }
  if (!reset || reset.used || reset.expiresAt < new Date()) {
    throw new Error('Invalid or expired reset token');
  }

  const hashed = await hashPassword(password);
  await client.user.update({
    where: { email: reset.email },
    data: { password: hashed, mustChangePassword: false },
  });

  await client.passwordReset.update({ where: { id: reset.id }, data: { used: true } });
  return { message: 'Password reset successfully' };
};

export const changePassword = async (userId, currentPassword, newPassword, module = null) => {
  const authClient = module ? getPrismaForModule(module) : getPrismaForModule('wood');
  let account = await authClient.user.findUnique({ where: { id: userId } });
  if (!account) {
    const otherClient = authClient === getPrismaForModule('wood') ? getPrismaForModule('dealer') : getPrismaForModule('wood');
    account = await otherClient.user.findUnique({ where: { id: userId } });
    if (account) {
      authClient = otherClient;
    }
  }
  if (!account) throw new Error('User not found');

  const valid = await comparePassword(currentPassword, account.password);
  if (!valid) throw new Error('Current password is incorrect');

  const hashed = await hashPassword(newPassword);
  await authClient.user.update({
    where: { id: userId },
    data: { password: hashed, mustChangePassword: false },
  });

  await createAuditLog({
    action: 'CHANGE_PASSWORD',
    userId,
  });

  return { message: 'Password updated successfully' };
};
