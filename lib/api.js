export async function apiFetch(path, opts = {}) {
  // FIXED: Changed to your actual Render URL
  const API = process.env.NEXT_PUBLIC_API_URL || 'https://asrp-dashboard-api.onrender.com';
  
  // Read the API token directly from the cookie
  const token = typeof window !== 'undefined' 
    ? document.cookie.split('; ').find(row => row.startsWith('api_token='))?.split('=')[1]
    : null;

  if (!token) {
    throw new Error('Authentication failed. You do not have the required Staff roles or your session expired. Please log out and log back in.');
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