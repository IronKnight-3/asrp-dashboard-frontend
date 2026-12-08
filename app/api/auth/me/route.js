import { NextResponse } from 'next/server';

export async function GET(request) {
  const userCookie = request.cookies.get('discord_user');
  if (!userCookie) return NextResponse.json({ user: null });
  try {
    const user = JSON.parse(userCookie.value);
    return NextResponse.json({ user });
  } catch {
    return NextResponse.json({ user: null });
  }
}