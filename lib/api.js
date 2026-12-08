let cachedToken = null;

export async function getApiToken() {
  if (cachedToken) return cachedToken;
  
  // Check session storage first
  if (typeof window !== 'undefined') {
    cachedToken = sessionStorage.getItem('api_token') || null;
    if (cachedToken) return cachedToken;
  }
  
  // Check for readable cookie
  if (typeof window !== 'undefined') {
    const cookieToken = document.cookie.split('; ').find(row => row.startsWith('api_token='))?.split('=')[1];
    if (cookieToken) {
      cachedToken = cookieToken;
      sessionStorage.setItem('api_token', cookieToken);
      return cachedToken;
    }
  }
  
  // If no token, ask Next.js to fetch it securely (this takes time if Render is asleep)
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
  
  // Show a loading state if this takes a while (Render waking up)
  const token = await getApiToken();
  
  if (!token) {
    throw new Error('Could not get an API token. The backend might be offline. Please refresh and try again.');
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