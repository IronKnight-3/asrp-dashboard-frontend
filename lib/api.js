let cachedToken = null;

export async function getApiToken() {
  if (cachedToken) return cachedToken;
  
  if (typeof window !== 'undefined') {
    cachedToken = sessionStorage.getItem('api_token') || null;
    if (cachedToken) return cachedToken;
  }
  
  try {
    const res = await fetch('/api/auth/session');
    if (!res.ok) return null;
    const data = await res.json();
    cachedToken = data.token;
    
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('api_token', data.token);
    }
    
    return cachedToken;
  } catch (err) {
    return null;
  }
}

export async function apiFetch(path, opts = {}) {
  const API = process.env.NEXT_PUBLIC_API_URL || 'https://asrp-dash-start.onrender.com';
  const token = await getApiToken();
  
  // If no token, force a re-login instead of crashing the UI
  if (!token) {
    if (typeof window !== 'undefined') {
      window.location.href = '/api/auth/discord';
    }
    throw new Error('Redirecting to login...');
  }
  
  const res = await fetch(`${API}${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });
  
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Request failed with status ${res.status}`);
  }
  
  return res;
}