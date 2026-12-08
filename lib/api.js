export async function apiFetch(path, opts = {}) {
  const API = process.env.NEXT_PUBLIC_API_URL || 'https://asrp-dash-start.onrender.com';
  
  // Read the API token directly from the cookie
  const token = typeof window !== 'undefined' 
    ? document.cookie.split('; ').find(row => row.startsWith('api_token='))?.split('=')[1]
    : null;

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