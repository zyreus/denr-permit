import dotenv from 'dotenv';
dotenv.config();

const moduleDatabaseUrl = (explicitUrl, databaseName) => {
  if (explicitUrl) return explicitUrl;
  if (!process.env.DATABASE_URL) return undefined;

  // Preserve the configured host and credentials while ensuring that the
  // legacy single URL is never used as a shared portal database.
  const url = new URL(process.env.DATABASE_URL);
  url.pathname = `/${databaseName}`;
  return url.toString();
};

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '5000', 10),
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  JWT_SECRET: process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? undefined : 'dev-secret'),
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || (process.env.NODE_ENV === 'production' ? undefined : 'dev-refresh-secret'),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '1h',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  MAIL_HOST: process.env.MAIL_HOST,
  MAIL_PORT: parseInt(process.env.MAIL_PORT || '587', 10),
  MAIL_USER: process.env.MAIL_USER,
  MAIL_PASS: process.env.MAIL_PASS,
  MAIL_FROM: process.env.MAIL_FROM || 'DENR Permit System <noreply@denr.gov.ph>',
  APP_NAME: process.env.APP_NAME || 'DENR Permit System',
  APP_URL: process.env.APP_URL || 'http://localhost:5000',
  SESSION_SECRET: process.env.SESSION_SECRET || 'denr-secret',
  DATABASE_URL_WOOD: moduleDatabaseUrl(process.env.DATABASE_URL_WOOD, 'denr_wood_processing'),
  DATABASE_URL_DEALER: moduleDatabaseUrl(process.env.DATABASE_URL_DEALER, 'denr_lumber_dealer'),
};
