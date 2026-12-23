// src/services/telecallerService.js
const API_BASE = import.meta.env.VITE_API_BASE || 'https://stood-rental-vigorous.ngrok-free.dev/api';
const getToken = () => localStorage.getItem('token');
const request = async (endpoint, options = {}) => {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
    ...options.headers,
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || error.error || `API error: ${response.status}`);
  }
  return response.json();
};
const perfQuery = (arg) => {
  const f = typeof arg === 'string' ? { period: arg } : (arg || {});
  const p = new URLSearchParams();
  if (f.from) { p.set('from', f.from); if (f.to) p.set('to', f.to); }
  else p.set('period', String(f.period || 'today').toLowerCase());
  return p.toString();
};

export const telecallerService = {
  getAll: () => request('/telecallers'),
  getById: (id) => request(`/telecallers/${id}`),
  getByEmployeeId: (empId) => request(`/telecallers/employee/${empId}`),
  
  create: (data) => {
    const { id, employeeId, ...cleanData } = data;
    return request('/telecallers', {
      method: 'POST',
      body: JSON.stringify(cleanData),
    });
  },
  
  update: (id, data) => {
    const { id: _, employeeId, ...cleanData } = data;
    return request(`/telecallers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(cleanData),
    });
  },
  
  delete: (id) => request(`/telecallers/${id}`, {
    method: 'DELETE',
  }),
  
  resetPassword: (id, newPassword) => request(`/telecallers/${id}/reset-password`, {
    method: 'POST',
    body: JSON.stringify({ newPassword }),
  }),
  
  toggleStatus: (id) => request(`/telecallers/${id}/toggle-status`, {
    method: 'PATCH',
  }),

  // Real call performance from the calls collection (Indian time).
  // arg = 'today' | 'week' | 'month' | 'year'   or   { period } | { from: 'yyyy-MM-dd', to: 'yyyy-MM-dd' }
  // A picked date / range (from, to) wins over the period. Week starts on Monday.
  getCallPerformance: (id, filter = 'today') =>
    request(`/telecallers/${encodeURIComponent(id)}/call-performance?${perfQuery(filter)}`),

  getAllCallPerformance: (filter = 'today') =>
    request(`/telecallers/call-performance?${perfQuery(filter)}`),
};

