import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req) {
  const accessToken = req.cookies.get('discord_token')?.value;
  if (!accessToken) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const { path, method, body, cadToken } = await req.json().catch(() => ({}));
  // Only ever proxy to our own API surface — never an arbitrary URL/path.
  if (!path || typeof path !== 'string' || !path.startsWith('/api/')) {
    return NextResponse.json({ error: 'Invalid API path' }, { status: 400 });
  }
  const API = process.env.NEXT_PUBLIC_API_URL || 'https://asrp-dashboard-api.onrender.com';

  try {
    const authRes = await fetch(`${API}/api/auth/exchange`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!authRes.ok) {
      const errText = await authRes.text();
      return NextResponse.json({ error: `Backend Auth Error: ${errText}` }, { status: 403 });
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
      return NextResponse.json({ error: `Backend Error: ${text.slice(0, 50) || 'Empty Response'}` }, { status: backendRes.status });
    }

    return NextResponse.json(data, { status: backendRes.status });

  } catch (error) {
    return NextResponse.json({ error: `Proxy Error: ${error.message}` }, { status: 500 });
  }
}