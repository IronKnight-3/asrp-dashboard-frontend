import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  const accessToken = req.cookies.get('discord_token')?.value;
  if (!accessToken) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const { path, method, body } = await req.json();
  const API = process.env.NEXT_PUBLIC_API_URL || 'https://asrp-dashboard-api.onrender.com';

  try {
    // 1. Exchange Discord token for JWT
    const authRes = await fetch(`${API}/api/auth/exchange`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!authRes.ok) return NextResponse.json({ error: 'Auth failed' }, { status: 403 });
    const { token } = await authRes.json();

    // 2. Forward the request to the actual backend
    const backendRes = await fetch(`${API}${path}`, {
      method: method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    const data = await backendRes.json();
    return NextResponse.json(data, { status: backendRes.status });

  } catch (error) {
    console.error('Proxy error:', error);
    return NextResponse.json({ error: 'Backend offline or unreachable' }, { status: 500 });
  }
}