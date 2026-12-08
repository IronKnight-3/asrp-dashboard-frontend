import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic'; // CRITICAL

export async function GET(req) {
  const accessToken = req.cookies.get('discord_token')?.value;
  if (!accessToken) return NextResponse.json({ error: 'no session' }, { status: 401 });
  
  const API = process.env.NEXT_PUBLIC_API_URL || 'https://asrp-dash-start.onrender.com';
  
  const r = await fetch(`${API}/api/auth/exchange`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  
  if (!r.ok) return NextResponse.json({ error: 'not staff' }, { status: 403 });
  const data = await r.json();
  return NextResponse.json(data);
}