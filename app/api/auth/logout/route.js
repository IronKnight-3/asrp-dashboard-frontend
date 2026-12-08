import { NextResponse } from 'next/server';

export async function GET() {
  const response = NextResponse.redirect('https://aksrp-dashboard-frontend.vercel.app/');
  response.cookies.delete('discord_user');
  response.cookies.delete('discord_token');
  return response;
}