import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  const permitModule = localStorage.getItem('permitModule');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (permitModule) config.headers['X-Permit-Module'] = permitModule;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        try {
          const { data } = await axios.post('/api/auth/refresh', { refreshToken });
          localStorage.setItem('accessToken', data.data.accessToken);
          original.headers.Authorization = `Bearer ${data.data.accessToken}`;
          return api(original);
        } catch {
          localStorage.clear();
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;

// Auth
export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  selectPermitModule: (module) => api.post('/auth/module', { module }),
  logoutModule: () => api.post('/auth/logout-module'),
  logout: (data) => api.post('/auth/logout', data),
  forgotPassword: (data) => api.post('/auth/forgot-password', data),
  resetPassword: (data) => api.post('/auth/reset-password', data),
  getProfile: () => api.get('/auth/profile'),
  updateProfile: (data) => api.put('/auth/profile', data),
  changePassword: (data) => api.put('/auth/change-password', data),
};

// Permits
export const permitAPI = {
  getAll: (params) => api.get('/permits', { params }),
  getById: (id) => api.get(`/permits/${id}`),
  create: (data) => api.post('/permits', data),
  update: (id, data) => api.put(`/permits/${id}`, data),
  delete: (id) => api.delete(`/permits/${id}`),
  bulkDelete: (ids) => api.post('/permits/bulk-delete', { ids }),
  renew: (id, data) => api.post(`/permits/${id}/renew`, data),
  import: (file) => {
    const form = new FormData();
    form.append('file', file);
    return api.post('/permits/import', form, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  export: (params) => api.get('/permits/export', { params, responseType: 'blob' }),
  search: (q) => api.get('/permits/search', { params: { q } }),
  filters: () => api.get('/permits/filters'),
  qr: (id) => api.get(`/permits/${id}/qr`),
  verify: (permNo) => api.get(`/permits/verify/${permNo}`),
  renewalHistory: (id) => api.get(`/permits/${id}/renewal-history`),
  timeline: (id) => api.get(`/permits/${id}/timeline`),
  sendEmail: (id) => api.post(`/permits/${id}/send-email`),
  getPhotos: (id, params) => api.get(`/permits/${id}/photos`, { params }),
  uploadPhotos: (id, formData) =>
    api.post(`/permits/${id}/photos`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
};

// Map / Geo Tracking
export const mapAPI = {
  permits: (params) => api.get('/map/permits', { params }),
  filter: (params) => api.get('/map/filter', { params }),
  stats: (params) => api.get('/map/stats', { params }),
  analytics: (params) => api.get('/map/analytics', { params }),
  filters: () => api.get('/map/filters'),
  getById: (id) => api.get(`/map/${id}`),
  exportExcel: (params) => api.get('/map/export/excel', { params, responseType: 'blob' }),
  exportGeoJSON: (params) => api.get('/map/export/geojson', { params }),
  exportKML: (params) => api.get('/map/export/kml', { params, responseType: 'blob' }),
};

// Photos
export const photoAPI = {
  delete: (id) => api.delete(`/photos/${id}`),
  setPrimary: (id) => api.patch(`/photos/${id}/primary`),
  stats: () => api.get('/photos/stats'),
  search: (params) => api.get('/photos/search', { params }),
};

// Collections
export const collectionAPI = {
  getAll: (params) => api.get('/collections', { params }),
  getById: (id) => api.get(`/collections/${id}`),
  create: (data) => api.post('/collections', data),
  update: (id, data) => api.put(`/collections/${id}`, data),
  delete: (id) => api.delete(`/collections/${id}`),
  stats: () => api.get('/collections/stats'),
  chart: (params) => api.get('/collections/chart', { params }),
  export: (params) => api.get('/collections/export', { params, responseType: 'blob' }),
};

// Dashboard
export const dashboardAPI = {
  admin: () => api.get('/dashboard/admin'),
  client: () => api.get('/dashboard/client'),
  notifications: (params) => api.get('/dashboard/notifications', { params }),
  auditLogs: (params) => api.get('/dashboard/audit-logs', { params }),
};

// Reports
export const reportAPI = {
  permits: (params) => api.get('/reports/permits', { params }),
  expired: () => api.get('/reports/expired'),
  expiring: (params) => api.get('/reports/expiring', { params }),
  districts: () => api.get('/reports/districts'),
  municipalities: (params) => api.get('/reports/municipalities', { params }),
  collections: (params) => api.get('/reports/collections', { params }),
  export: (type, params) => api.get(`/reports/export/${type}`, { params, responseType: 'blob' }),
  users: () => api.get('/reports/users'),
  createUser: (data) => api.post('/reports/users', data),
  updateUser: (id, data) => api.put(`/reports/users/${id}`, data),
  deleteUser: (id) => api.delete(`/reports/users/${id}`),
  clients: () => api.get('/reports/clients'),
  createClient: (data) => api.post('/reports/clients', data),
  updateClient: (id, data) => api.put(`/reports/clients/${id}`, data),
  deleteClient: (id) => api.delete(`/reports/clients/${id}`),
};

// Unified Users
export const usersAPI = {
  list: (params) => api.get('/users', { params }),
  get: (id) => api.get(`/users/${id}`),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.patch(`/users/${id}`, data),
  changeRole: (id, role) => api.patch(`/users/${id}/role`, { role }),
  resetPassword: (id) => api.patch(`/users/${id}/reset-password`),
  remove: (id) => api.delete(`/users/${id}`),
};

// Notifications (email logs)
export const notificationAPI = {
  getLogs: (params) => api.get('/notifications/logs', { params }),
  getStats: () => api.get('/notifications/stats'),
};

// Client in-app notifications
export const clientNotificationAPI = {
  list: (params) => api.get('/client/notifications', { params }),
  unread: () => api.get('/client/notifications/unread'),
  markRead: (id) => api.patch(`/client/notifications/${id}/read`),
  markAllRead: () => api.patch('/client/notifications/read-all'),
  remove: (id) => api.delete(`/client/notifications/${id}`),
};

// Admin in-app notification management
export const adminNotificationAPI = {
  list: (params) => api.get('/admin/notifications', { params }),
  create: (data) => api.post('/admin/notifications', data),
  update: (id, data) => api.put(`/admin/notifications/${id}`, data),
  remove: (id) => api.delete(`/admin/notifications/${id}`),
};
