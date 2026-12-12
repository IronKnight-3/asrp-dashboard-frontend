import { NextResponse } from 'next/server';
import { touchSessionCookies } from '@/lib/sessionCookies';

export const dynamic = 'force-dynamic';

// BUG FIX: this used to return only { user } — no `role`. Every page reads
// data.role (Management gating, Staff panel High-Rank edit/void buttons,
// Sidebar tab filtering), so role was always undefined: High Rank+ users
// never saw the punishment Edit/Void buttons or Pending BOLOs, and the
// Management gate failed open. Resolve the real tier from the API
// (GET /api/me/role, which maps Discord roles -> team via the bot's ranks).
export async function GET(request) {
  const userCookie = request.cookies.get('discord_user');
  if (!userCookie) return NextResponse.json({ user: null, role: null });
  let user;
  try {
    user = JSON.parse(userCookie.value);
  } catch {
    return NextResponse.json({ user: null, role: null });
  }

  let role = null;
  let isMember = false;
  let isServerOwner = false;
  let canViewDiscordStaff = false;
  let canReviewAppeals = false;
  let canManageDiscordStaff = false;
  let highRankAccess = false;
  let canAccessTrainings = false;
  const accessToken = request.cookies.get('discord_token')?.value;
  if (accessToken) {
    try {
      const API = process.env.NEXT_PUBLIC_API_URL || 'https://asrp-dashboard-api.onrender.com';
      const r = await fetch(`${API}/api/me/role`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: 'no-store',
      });
      if (r.ok) {
        const data = await r.json();
        role = data.role || null;
        isMember = !!data.isMember || role === 'member';
        isServerOwner = !!data.isServerOwner;
        canViewDiscordStaff = !!data.canViewDiscordStaff;
        canReviewAppeals = !!data.canReviewAppeals;
        canManageDiscordStaff = !!data.canManageDiscordStaff;
        highRankAccess = !!data.highRankAccess;
        canAccessTrainings = !!data.canAccessTrainings;
      }
    } catch {
      role = null; // API unreachable — pages still gate server-side via the API
    }
  }

  return touchSessionCookies(NextResponse.json({ user, role, isMember, isServerOwner, canViewDiscordStaff, canReviewAppeals, canManageDiscordStaff, highRankAccess, canAccessTrainings }), request);
}
