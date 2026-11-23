const API_BASES = [
  'https://oj.api.thetechdude.io.vn/api',
  'https://oj.api.10th012013.duckdns.org/api',
];

// Start with preferred host from localStorage if valid, otherwise index 0
let currentHostIndex = 0;
try {
  const savedHost = localStorage.getItem('oj_preferred_api_host');
  if (savedHost && API_BASES.includes(savedHost)) {
    currentHostIndex = API_BASES.indexOf(savedHost);
  }
} catch {
  // Ignore storage errors in restricted contexts
}

// Clear any legacy persistent token so shared/cloned browser profiles cannot reuse old logins
try {
  localStorage.removeItem('oj_token');
} catch {
  // Ignore
}

export const getApiBase = () => API_BASES[currentHostIndex];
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

  // Build list of hosts to try, prioritizing current active host
  const hostsToTry = [
    API_BASES[currentHostIndex],
    ...API_BASES.filter((_, idx) => idx !== currentHostIndex),
  ];

  let lastError = null;

  for (let i = 0; i < hostsToTry.length; i++) {
    const base = hostsToTry[i];
    try {
      const res = await fetch(base + path, { method, headers, body: payload });

      // If server returned 502/503/504 Bad Gateway / Service Unavailable, failover to fallback
      if ([502, 503, 504].includes(res.status) && i < hostsToTry.length - 1) {
        console.warn(`[API] Host ${base} returned HTTP ${res.status}. Switching to fallback host...`);
        continue;
      }

      // Successful connection: update active host
      currentHostIndex = API_BASES.indexOf(base);
      try {
        localStorage.setItem('oj_preferred_api_host', base);
      } catch {
        // Ignore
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
    } catch (err) {
      // Check if it's a network/DNS/connection error that warrants failover
      const isNetworkErr =
        err.name === 'TypeError' ||
        err.message?.includes('fetch') ||
        err.message?.includes('NetworkError') ||
        err.message?.includes('Failed to fetch') ||
        !err.status;

      if (isNetworkErr && i < hostsToTry.length - 1) {
        console.warn(`[API] Connection failed to ${base}: ${err.message}. Failing over to next host...`);
        lastError = err;
        continue;
      }

      // Application error (e.g. 400 Bad Request, 401 Unauthorized, 429 Rate Limit from backend), rethrow
      throw err;
    }
  }

  if (lastError) throw lastError;
}
