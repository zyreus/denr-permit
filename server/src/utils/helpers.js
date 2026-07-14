export const calculatePermitStatus = (dateExpy) => {
  if (!dateExpy) return 'ACTIVE';

  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const expiry = new Date(dateExpy);
  expiry.setHours(0, 0, 0, 0);

  const diffDays = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return 'EXPIRED';
  if (diffDays <= 30) return 'EXPIRING_SOON';
  return 'ACTIVE';
};

export const getDaysUntilExpiry = (dateExpy) => {
  if (!dateExpy) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const expiry = new Date(dateExpy);
  expiry.setHours(0, 0, 0, 0);
  return Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));
};

export const parseDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return value;
  const parsed = new Date(value);
  return isNaN(parsed.getTime()) ? null : parsed;
};

export const formatDate = (date) => {
  if (!date) return '';
  return new Date(date).toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

export const buildPagination = (page, limit, total) => {
  const currentPage = parseInt(page, 10) || 1;
  const perPage = parseInt(limit, 10) || 10;
  const totalPages = Math.ceil(total / perPage);
  return {
    page: currentPage,
    limit: perPage,
    total,
    totalPages,
    hasNext: currentPage < totalPages,
    hasPrev: currentPage > 1,
  };
};

export const sanitizeUser = (user) => {
  const { password, ...rest } = user;
  return rest;
};
