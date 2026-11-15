const BASE = (import.meta.env.VITE_API_BASE || '/api').replace(/\/$/, '');

export const getToken = () => localStorage.getItem('oj_token');
export const setToken = (t) => (t ? localStorage.setItem('oj_token', t) : localStorage.removeItem('oj_token'));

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
  const res = await fetch(BASE + path, { method, headers, body: payload });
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
