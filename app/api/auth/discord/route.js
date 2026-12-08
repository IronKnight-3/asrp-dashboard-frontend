import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const DISCORD_CLIENT_ID = process.env.DISCORD_CLIENT_ID;
const DISCORD_CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET;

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

  const API = process.env.NEXT_PUBLIC_API_URL || 'https://asrp-dash-start.onrender.com';
  let role = null;
  let apiToken = null;

  // Try to get the API token, but DON'T FAIL if Render is asleep
  try {
    const roleRes = await fetch(`${API}/api/auth/exchange`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });
    if (roleRes.ok) {
      const roleData = await roleRes.json();
      role = roleData.role;
      apiToken = roleData.token;
    }
  } catch(e) { 
    console.error("Backend exchange failed (Render likely asleep):", e); 
  }

  const response = NextResponse.redirect(`${PRODUCTION_URL}/`);
  const cookieOptions = { secure: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 7 };
  
  // ALWAYS set the discord cookies so we can log them into the UI
  response.cookies.set('discord_user', JSON.stringify(user), { ...cookieOptions, httpOnly: true });
  response.cookies.set('discord_token', tokenData.access_token, { ...cookieOptions, httpOnly: true });
  response.cookies.set('discord_role', role || 'none', { ...cookieOptions, httpOnly: true });
  
  // Only set the API token if we actually got it
  if (apiToken) {
    response.cookies.set('api_token', apiToken, { ...cookieOptions, httpOnly: false });
  }

  return response;
}