const API_BASE_URL = import.meta.env.VITE_API_URL || "/api";

const getToken = () =>
  localStorage.getItem("token") ||
  localStorage.getItem("accessToken");

const request = async (endpoint) => {
  const token = getToken();

  const response = await fetch(
    `${API_BASE_URL}${endpoint}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        ...(token
          ? {
              Authorization: `Bearer ${token}`,
            }
          : {}),
      },
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message ||
        data.error ||
        `Request failed with status ${response.status}`
    );
  }

  return data;
};

// arg = 'MONTH' | { period: 'MONTH', from: 'yyyy-MM-dd', to: 'yyyy-MM-dd' }   (from/to win over period)
const q = (arg = 'MONTH') => {
  const f = typeof arg === 'string' ? { period: arg } : (arg || {});
  const p = new URLSearchParams();
  p.set('period', f.period || 'MONTH');
  if (f.from) { p.set('from', f.from); if (f.to) p.set('to', f.to); }
  return p.toString();
};

export const reportService = {
  getMyReport: (period = "MONTH") =>
    request(
      `/reports/mine?${q(period)}`
    ),

  getOverallReport: (period = "MONTH") =>
    request(
      `/reports/overall?${q(period)}`
    ),

  getTelecallerReports: (period = "MONTH") =>
    request(
      `/reports/telecallers?${q(period)}`
    ),

  getTelecallerReport: (username, period = "MONTH") =>
    request(
      `/reports/telecallers/${encodeURIComponent(username)}?${q(period)}`
    ),
};

