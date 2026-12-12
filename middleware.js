import { NextResponse } from "next/server";
import { touchSessionCookies } from "./lib/sessionCookies";

// Sliding login renewal: every real visit re-issues the session cookies
// with a fresh 3-day expiry (see lib/sessionCookies.js). Requests to the
// auth/proxy routes manage their own cookie touches, and static files
// don't count as a visit.
export function middleware(req) {
  const { pathname } = req.nextUrl;
  if (
    pathname.startsWith("/api/auth/") ||
    pathname === "/api/proxy" ||
    /\.[a-zA-Z0-9]+$/.test(pathname)
  ) {
    return NextResponse.next();
  }
  return touchSessionCookies(NextResponse.next(), req);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
