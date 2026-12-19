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
      throw new Error('Không thể kết nối tới máy chủ API. Vui lòng thử lại sau.');
    }
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    let msg = data?.detail ?? res.statusText;
    if (Array.isArray(msg)) msg = msg.map((d) => `${d.loc?.slice(1).join('.')}: ${d.msg}`).join('; ');
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}
