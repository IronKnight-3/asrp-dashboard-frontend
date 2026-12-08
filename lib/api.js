let cachedToken = null;

export async function getApiToken() {
  if (cachedToken) return cachedToken;
  
  if (typeof window !== 'undefined') {
    cachedToken = sessionStorage.getItem('api_token') || null;
    if (cachedToken) return cachedToken;
  }
  
  const accessToken = document.cookie
    .split('; ')
    .find(row => row.startsWith('discord_token='))
    ?.split('=')[1];
  
  if (!accessToken) return null;
  
  const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
  const res = await fetch(`${API}/api/auth/exchange`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  
  if (!res.ok) return null;
  const data = await res.json();
  cachedToken = data.token;
  
  if (typeof window !== 'undefined') {
    sessionStorage.setItem('api_token', data.token);
  }
  
  return cachedToken;
}

export async function apiFetch(path, opts = {}) {
  const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
  const token = await getApiToken();
  
  if (!token) {
    throw new Error('Not authenticated');
  }
  
  return fetch(`${API}${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });
}