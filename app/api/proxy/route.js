import { NextResponse } from 'next/server';
import { touchSessionCookies } from '@/lib/sessionCookies';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req) {
  const accessToken = req.cookies.get('discord_token')?.value;
  if (!accessToken) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const { path, method, body, cadToken } = await req.json().catch(() => ({}));
  // Only ever proxy to our own API surface — never an arbitrary URL/path.
  if (!path || typeof path !== 'string' || !/^\/api\/[A-Za-z0-9\/_\-.]+$/.test(path) || path.includes('..') || /%2e/i.test(path)) {
    return touchSessionCookies(NextResponse.json({ error: 'Invalid API path' }, { status: 400 }), req);
  }
  const API = process.env.NEXT_PUBLIC_API_URL || 'https://asrp-dashboard-api.onrender.com';

  try {
    const authRes = await fetch(`${API}/api/auth/exchange`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!authRes.ok) {
      const errText = await authRes.text();
      return touchSessionCookies(NextResponse.json({ error: `Backend Auth Error: ${errText}` }, { status: 403 }), req);
    }
    
    const { token } = await authRes.json();

    const backendRes = await fetch(`${API}${path}`, {
      method: method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(cadToken ? { 'x-cad-token': String(cadToken) } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    const text = await backendRes.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return touchSessionCookies(NextResponse.json({ error: `Backend Error: ${text.slice(0, 50) || 'Empty Response'}` }, { status: backendRes.status }), req);
    }

    return touchSessionCookies(NextResponse.json(data, { status: backendRes.status }), req);

  } catch (error) {
    return touchSessionCookies(NextResponse.json({ error: `Proxy Error: ${error.message}` }, { status: 500 }), req);
  }
}