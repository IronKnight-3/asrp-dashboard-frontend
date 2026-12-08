import { NextResponse } from 'next/server';
import { getUserFromCookies } from '@/lib/auth';

export async function GET(request) {
  const user = getUserFromCookies(request.cookies);
  return NextResponse.json({ user });
}