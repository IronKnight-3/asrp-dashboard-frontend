// Server-side helpers for the aksrp_session cookie (our own API JWT).
// The frontend never holds the raw Discord access token anymore: at login
// the OAuth callback exchanges it once for a session JWT, and this helper
// rotates that JWT via POST /api/auth/refresh when it nears expiry.
const API = process.env.NEXT_PUBLIC_API_URL || "https://asrp-dashboard-api.onrender.com";

export function jwtExpiry(token) {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(Buffer.from(part, "base64").toString());
    return payload.exp || 0;
  } catch {
    return 0;
  }
}

export function nearExpiry(token) {
  const exp = jwtExpiry(token);
  return !exp || exp * 1000 - Date.now() < 2 * 86400000;
}

export async function refreshSessionToken(token) {
  try {
    const r = await fetch(`${API}/api/auth/refresh`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!r.ok) return null;
    const d = await r.json();
    return d.token || null;
  } catch {
    return null;
  }
}

export async function exchangeDiscordToken(accessToken) {
  try {
    const r = await fetch(`${API}/api/auth/exchange`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!r.ok) return null;
    const d = await r.json();
    return d.token || null;
  } catch {
    return null;
  }
}
