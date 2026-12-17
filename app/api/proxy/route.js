import { NextResponse } from 'next/server';
import { touchSessionCookies, cookieOptsFor } from '@/lib/sessionCookies';
import { nearExpiry, refreshSessionToken, exchangeDiscordToken } from '@/lib/sessionToken';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req) {
  const { path, method, body, cadToken, pagePath } = await req.json().catch(() => ({}));
  // Only ever proxy to our own API surface - never an arbitrary URL/path.
  const qIdx = typeof path === 'string' ? path.indexOf('?') : -1;
  const pathname = qIdx === -1 ? path : path.slice(0, qIdx);
  const badChar = (str) => [...str].some((c) => { const n = c.charCodeAt(0); return n <= 32 || n === 127 || n === 92 || c === '#'; });
  const pathOk = typeof path === 'string'
    && /^\/api\/[A-Za-z0-9\/_\-.]+$/.test(pathname)
    && !pathname.includes('..')
    && !/%2e|%2f|%5c/i.test(pathname)
    && !badChar(path);
  if (!pathOk) {
    return touchSessionCookies(NextResponse.json({ error: 'Invalid API path' }, { status: 400 }), req);
  }

  // Credential: our own aksrp_session JWT. Legacy browsers still carrying a
  // raw `discord_token` cookie are exchanged once here, the JWT overwrites
  // the cookie, and the Discord token cookie is deleted (migration).
  let sessionToken = req.cookies.get('aksrp_session')?.value || null;
  const legacyToken = req.cookies.get('discord_token')?.value || null;
  // The emergency owner-password unlock must work signed-out - that is its
  // entire purpose (owner locked out by their own site lock, possibly with
  // no/expired session). The API endpoint itself is password-gated and
  // rate-limited, so forwarding this one path without a session is safe.
  const isEmergencyUnlock = pathname === '/api/webcontrol/emergency-unlock';
  if (!sessionToken && !legacyToken && !isEmergencyUnlock) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const API = process.env.NEXT_PUBLIC_API_URL || 'https://asrp-dashboard-api.onrender.com';
  let migrated = null;

  const finish = (resp) => {
    const out = touchSessionCookies(resp, req);
    if (migrated) {
      out.cookies.set('aksrp_session', migrated, cookieOptsFor(req));
      out.cookies.delete('discord_token');
    }
    return out;
  };

  try {
    if (!sessionToken && legacyToken) {
      sessionToken = await exchangeDiscordToken(legacyToken);
      if (!sessionToken) return finish(NextResponse.json({ error: 'Backend Auth Error: session exchange failed' }, { status: 403 }));
      migrated = sessionToken;
    } else if (sessionToken && nearExpiry(sessionToken)) {
      const fresh = await refreshSessionToken(sessionToken);
      if (fresh) { sessionToken = fresh; migrated = fresh; }
    }

  // Presence heartbeat: called by the frontend proxy (server-to-server) on
  // every authenticated request, so "who's on the website" reflects real
  // activity without extra client polling. Also carries the page path so
  // Web Control can show which section each user is in. Never blocks.
  if (sessionToken) {
    fetch(`${API}/api/presence/heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionToken}` },
      body: JSON.stringify({ path: typeof pagePath === 'string' ? pagePath.slice(0, 200) : null }),
    }).catch(() => {});
  }

    const backendRes = await fetch(`${API}${path}`, {
      method: method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
        ...(cadToken ? { 'x-cad-token': String(cadToken) } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    const text = await backendRes.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return finish(NextResponse.json({ error: `Backend Error: ${text.slice(0, 50) || 'Empty Response'}` }, { status: backendRes.status }));
    }

    return finish(NextResponse.json(data, { status: backendRes.status }));

  } catch (error) {
    return finish(NextResponse.json({ error: `Proxy Error: ${error.message}` }, { status: 500 }));
  }
}
