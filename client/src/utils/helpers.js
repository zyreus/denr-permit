export const formatCurrency = (amount) => {
  return new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(amount || 0);
};

export const formatDate = (date) => {
  if (!date) return 'N/A';
  return new Date(date).toLocaleDateString('en-PH', {
    year: 'numeric', month: 'short', day: 'numeric',
  });
};

export const formatDateTime = (date) => {
  if (!date) return 'N/A';
  return new Date(date).toLocaleString('en-PH', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
};

export const getStatusBadge = (status) => {
  const map = {
    ACTIVE: 'badge-active',
    EXPIRING_SOON: 'badge-expiring',
    EXPIRED: 'badge-expired',
  };
  return map[status] || 'badge-active';
};

export const getStatusLabel = (status) => {
  const map = {
    ACTIVE: 'Active',
    EXPIRING_SOON: 'Expiring Soon',
    EXPIRED: 'Expired',
  };
  return map[status] || status;
};

export const downloadBlob = (blob, filename) => {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.URL.revokeObjectURL(url);
};

export const getDaysUntilExpiry = (dateExpy) => {
  if (!dateExpy) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const expiry = new Date(dateExpy);
  expiry.setHours(0, 0, 0, 0);
  return Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));
};

export const isAdmin = (role) => ['SUPER_ADMIN', 'DISTRICT_ADMIN'].includes(role);
export const isSuperAdmin = (role) => role === 'SUPER_ADMIN';
