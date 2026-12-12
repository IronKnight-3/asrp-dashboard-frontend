import { NextResponse } from 'next/server';
import { SESSION_MAX_AGE_SECONDS } from '@/lib/sessionCookies';

export const dynamic = 'force-dynamic';

const DISCORD_CLIENT_ID = process.env.DISCORD_CLIENT_ID;
const DISCORD_CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET;

// Redirect URI must match what's registered in the Discord developer portal.
// Defaults to the site the request came from (so localhost/previews work if
// you register them); override with NEXT_PUBLIC_APP_URL / DISCORD_REDIRECT_URI.

export async function GET(request) {
  const url = new URL(request.url);
  const base = process.env.NEXT_PUBLIC_APP_URL || url.origin;
  const REDIRECT_URI = process.env.DISCORD_REDIRECT_URI || `${base}/api/auth/discord`;
  const code = url.searchParams.get('code');

  if (!code) {
    const discordAuthUrl = `https://discord.com/api/oauth2/authorize?client_id=${DISCORD_CLIENT_ID}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&response_type=code&scope=identify%20guilds`;
    return NextResponse.redirect(discordAuthUrl);
  }

  const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: DISCORD_CLIENT_ID,
      client_secret: DISCORD_CLIENT_SECRET,
      grant_type: 'authorization_code',
      code,
      redirect_uri: REDIRECT_URI,
    }),
  });

  const tokenData = await tokenRes.json();
  if (!tokenData.access_token) {
    return NextResponse.json({ error: 'Failed to get token' }, { status: 400 });
  }

  const userRes = await fetch('https://discord.com/api/users/@me', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  const user = await userRes.json();

  const response = NextResponse.redirect(`${base}/`);
  // Remembered for 3 days, sliding (renewed on every visit — see
  // middleware.js / lib/sessionCookies.js); 3 idle days = log in again.
  const cookieOptions = { secure: base.startsWith('https://'), sameSite: 'lax', path: '/', maxAge: SESSION_MAX_AGE_SECONDS };
  
  // Save the Discord token. The proxy will use this later.
  response.cookies.set('discord_user', JSON.stringify(user), { ...cookieOptions, httpOnly: true });
  response.cookies.set('discord_token', tokenData.access_token, { ...cookieOptions, httpOnly: true });

  return response;
}