import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const response = NextResponse.redirect(`${origin}/`);
  
  response.cookies.delete('discord_user');
  response.cookies.delete('discord_token');
  response.cookies.delete('aksrp_session');
  response.cookies.delete('discord_role');
  
  return response;
}