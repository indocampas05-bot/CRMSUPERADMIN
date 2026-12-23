// src/services/callStatsService.js
// Company-wide call numbers for any period or date (Indian time, decided by the server).
const API_BASE = import.meta.env.VITE_API_BASE || 'https://stood-rental-vigorous.ngrok-free.dev/api';

const query = (filter) => {
  const p = new URLSearchParams();
  if (filter && filter.from) { p.set('from', filter.from); if (filter.to) p.set('to', filter.to); }
  else p.set('period', String((filter && filter.period) || 'today').toLowerCase());
  return p.toString();
};

const request = async (path) => {
  const token = localStorage.getItem('token');
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      Accept: 'application/json',
      'ngrok-skip-browser-warning': 'true',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message || body.error || `API error: ${response.status}`);
  return body;
};

export const callStatsService = {
  // { totalCalls, answered, notAnswered, interested, notInterested, callBack, talkSecs }
  getAllStats: (filter) => request(`/calls/stats/all?${query(filter)}`),
  // { today: {...}, week: {...}, month: {...}, year: {...} } in one request
  getAllPeriodStats: () => request('/calls/stats/all/periods'),
};

export default callStatsService;
