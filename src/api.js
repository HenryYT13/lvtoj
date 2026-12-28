const base = (import.meta.env.VITE_API_BASE ||
  (import.meta.env.DEV ? '/api' : 'https://oj.api.thetechdude.io.vn/api')).replace(/\/+$/, '');
if (base !== '/api' && base !== 'https://oj.api.thetechdude.io.vn/api') {
  throw new Error('Invalid VITE_API_BASE');
}
export const getApiBase = () => base;
export const getToken = () => localStorage.getItem('oj_token') || sessionStorage.getItem('oj_token');
export const setToken = (t) => {
  sessionStorage.removeItem('oj_token');
  if (t) localStorage.setItem('oj_token', t);
  else localStorage.removeItem('oj_token');
};

export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (form) {
    payload = new URLSearchParams(form);
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
  } else if (body !== undefined) {
    payload = JSON.stringify(body);
    headers['Content-Type'] = 'application/json';
  }

  let res;
  try {
    res = await fetch(base + path, { method, headers, body: payload, redirect: 'follow' });
  } catch {
    try {
      res = await fetch(base + path, { method, headers, body: payload, redirect: 'follow' });
    } catch {
      const netErr = new Error('Unable to connect to the API server.');
      netErr.code = 'API_UNREACHABLE';
      throw netErr;
    }
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    let raw = data?.detail ?? res.statusText;
    let code = null;
    let msg = raw;
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      code = raw.code || null;
      msg = raw.message || JSON.stringify(raw);
    } else if (Array.isArray(raw)) {
      msg = raw.map((d) => `${d.loc?.slice(1).join('.')}: ${d.msg}`).join('; ');
    }
    const err = new Error(String(msg || res.statusText));
    err.status = res.status;
    if (code) err.code = code;
    throw err;
  }
  return data;
}
