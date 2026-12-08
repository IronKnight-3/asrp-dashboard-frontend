import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const DISCORD_CLIENT_ID = process.env.DISCORD_CLIENT_ID;
const DISCORD_CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET;

// Force the production URL for OAuth
const PRODUCTION_URL = 'https://aksrp-dashboard-frontend.vercel.app';
const REDIRECT_URI = `${PRODUCTION_URL}/api/auth/discord`;

export async function GET(request) {
  const url = new URL(request.url);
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
      redirect_uri: REDIRECT_URI, // Must match exactly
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

  const API = process.env.NEXT_PUBLIC_API_URL || 'https://asrp-dash-start.onrender.com';
  let role = null;
  try {
    const roleRes = await fetch(`${API}/api/me/role`, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });
    if (roleRes.ok) {
      const roleData = await roleRes.json();
      role = roleData.role;
    }
  } catch(e) {}

  const response = NextResponse.redirect(`${PRODUCTION_URL}/`);
  const cookieOptions = { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 7 };
  
  response.cookies.set('discord_user', JSON.stringify(user), cookieOptions);
  response.cookies.set('discord_token', tokenData.access_token, cookieOptions);
  response.cookies.set('discord_role', role || 'none', cookieOptions);

  return response;
}