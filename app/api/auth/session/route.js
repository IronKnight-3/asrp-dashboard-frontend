import { NextResponse } from 'next/server';
import { touchSessionCookies, cookieOptsFor } from '@/lib/sessionCookies';
import { nearExpiry, refreshSessionToken, exchangeDiscordToken } from '@/lib/sessionToken';

export const dynamic = 'force-dynamic';

// Returns { token, role, discordId } for callers that need the API JWT
// directly. Uses the aksrp_session cookie when present; legacy
// discord_token cookies are exchanged, replaced, and deleted.
export async function GET(req) {
  const API = process.env.NEXT_PUBLIC_API_URL || 'https://asrp-dashboard-api.onrender.com';

  let sessionToken = req.cookies.get('aksrp_session')?.value || null;
  const legacyToken = req.cookies.get('discord_token')?.value || null;
  let migrated = null;

  if (sessionToken) {
    if (nearExpiry(sessionToken)) {
      const fresh = await refreshSessionToken(sessionToken);
      if (fresh) { sessionToken = fresh; migrated = fresh; }
    }
    const r = await fetch(`${API}/api/me/role`, { headers: { Authorization: `Bearer ${sessionToken}` } }).catch(() => null);
    if (!r || !r.ok) return NextResponse.json({ error: 'no session' }, { status: 401 });
    const d = await r.json();
    const resp = touchSessionCookies(NextResponse.json({ token: sessionToken, role: d.role || null, discordId: d.discordId || null }), req);
    if (migrated) resp.cookies.set('aksrp_session', migrated, cookieOptsFor(req));
    return resp;
  }

  if (!legacyToken) return NextResponse.json({ error: 'no session' }, { status: 401 });
  const jwt = await exchangeDiscordToken(legacyToken);
  if (!jwt) return NextResponse.json({ error: 'not staff' }, { status: 403 });
  const r = await fetch(`${API}/api/me/role`, { headers: { Authorization: `Bearer ${jwt}` } }).catch(() => null);
  const d = r && r.ok ? await r.json().catch(() => ({})) : {};
  const resp = touchSessionCookies(NextResponse.json({ token: jwt, role: d.role || null, discordId: d.discordId || null }), req);
  resp.cookies.set('aksrp_session', jwt, cookieOptsFor(req));
  resp.cookies.delete('discord_token');
  return resp;
}
