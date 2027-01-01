import { NextResponse } from 'next/server';
import { touchSessionCookies, cookieOptsFor } from '@/lib/sessionCookies';
import { nearExpiry, refreshSessionToken, exchangeDiscordToken } from '@/lib/sessionToken';

export const dynamic = 'force-dynamic';

// Returns { user, role, ...flags }. The credential sent to the API is our
// own aksrp_session JWT (GET /api/me/role verifies it and re-resolves the
// role fresh) - legacy `discord_token` cookies are exchanged + replaced
// on first use after this deploy, then deleted.
export async function GET(request) {
  const userCookie = request.cookies.get('discord_user');
  if (!userCookie) {
    // Signed-out visitors (public pages) still need Web Control lock
    // state so the shell can show the lock screen when the site is locked.
    let webControl = { siteLocked: false, lockedModules: [] };
    try {
      const API0 = process.env.NEXT_PUBLIC_API_URL || 'https://linus-schaber23465.prod.page';
      const r = await fetch(`${API0}/api/webcontrol/status`, { cache: 'no-store' });
      if (r.ok) { const d = await r.json(); webControl = { siteLocked: !!d.siteLocked, lockedModules: Array.isArray(d.lockedModules) ? d.lockedModules : [] }; }
    } catch {}
    return NextResponse.json({ user: null, role: null, webControl });
  }
  let user;
  try {
    user = JSON.parse(userCookie.value);
  } catch {
    return NextResponse.json({ user: null, role: null });
  }

  let role = null;
  let isMember = false;
  let isServerOwner = false;
  let canViewDiscordStaff = false;
  let canReviewAppeals = false;
  let canManageDiscordStaff = false;
  let highRankAccess = false;
  let canAccessTrainings = false;
  let hasCadAccess = false;
  let webBlocked = false;
  let webControl = { siteLocked: false, lockedModules: [] };

  let sessionToken = request.cookies.get('aksrp_session')?.value || null;
  const legacyToken = request.cookies.get('discord_token')?.value || null;
  let migrated = null;

  if (sessionToken && nearExpiry(sessionToken)) {
    const fresh = await refreshSessionToken(sessionToken);
    if (fresh) { sessionToken = fresh; migrated = fresh; }
  }
  const bearer = sessionToken || legacyToken;

  if (bearer) {
    try {
      const API = process.env.NEXT_PUBLIC_API_URL || 'https://linus-schaber23465.prod.page';
      const r = await fetch(`${API}/api/me/role`, {
        headers: { Authorization: `Bearer ${bearer}` },
        cache: 'no-store',
      });
      if (r.ok) {
        const data = await r.json();
        role = data.role || null;
        isMember = !!data.isMember || role === 'member';
        isServerOwner = !!data.isServerOwner;
        canViewDiscordStaff = !!data.canViewDiscordStaff;
        canReviewAppeals = !!data.canReviewAppeals;
        canManageDiscordStaff = !!data.canManageDiscordStaff;
        highRankAccess = !!data.highRankAccess;
        canAccessTrainings = !!data.canAccessTrainings;
        hasCadAccess = !!data.hasCadAccess;
        // Must be forwarded: the shell shows the blocked screen (with the
        // appeal form) from this flag.
        webBlocked = !!data.webBlocked;
        webControl = data.webControl || webControl;
        if (!sessionToken && legacyToken) {
          const jwt = await exchangeDiscordToken(legacyToken);
          if (jwt) migrated = jwt;
        }
      }
    } catch {
      role = null; // API unreachable - pages still gate server-side via the API
    }
  }

  const resp = touchSessionCookies(NextResponse.json({ user, role, isMember, isServerOwner, canViewDiscordStaff, canReviewAppeals, canManageDiscordStaff, highRankAccess, canAccessTrainings, hasCadAccess, webBlocked, webControl }), request);
  if (migrated) {
    resp.cookies.set('aksrp_session', migrated, cookieOptsFor(request));
    resp.cookies.delete('discord_token');
  }
  return resp;
}
