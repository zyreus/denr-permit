export const formatCurrency = (amount) => {
  return new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(amount || 0);
};

/** Format a date for <input type="date"> (YYYY-MM-DD). */
export const toDateInputValue = (date) => {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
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
    CANCELLED: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
    RENEWED: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  };
  return map[status] || 'badge-active';
};

export const getStatusLabel = (status) => {
  const map = {
    ACTIVE: 'Active',
    EXPIRING_SOON: 'Expiring Soon',
    EXPIRED: 'Expired',
    CANCELLED: 'Cancelled',
    RENEWED: 'Renewed',
  };
  return map[status] || status;
};

export const MAP_STATUS_COLORS = {
  ACTIVE: '#22c55e',
  EXPIRING_SOON: '#eab308',
  EXPIRED: '#ef4444',
  CANCELLED: '#9ca3af',
  RENEWED: '#3b82f6',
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

/** Resolve uploaded media paths for Vite proxy / production. */
export const mediaUrl = (path) => {
  if (!path) return '';
  if (/^https?:\/\//i.test(path) || path.startsWith('blob:') || path.startsWith('data:')) return path;
  return path.startsWith('/') ? path : `/${path}`;
};
