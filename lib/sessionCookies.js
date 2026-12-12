// Sliding 3-day login memory. The credential cookie is now `aksrp_session`
// — our OWN API session JWT (minted at Discord login via
// POST /api/auth/exchange) — never the raw Discord access token. Old
// `discord_token` cookies still exist on already-logged-in browsers; the
// proxy/me routes exchange-and-replace them on first traffic after this
// deploy, then delete them. Visiting at least once every 3 days keeps you
// signed in (cookies re-issued fresh); 3 idle days = log in again.
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 3;

export function cookieOptsFor(req) {
  const proto = req?.headers?.get?.("x-forwarded-proto") || "";
  const secure = proto.startsWith("https") || String(req?.url || "").startsWith("https://");
  return { httpOnly: true, sameSite: "lax", path: "/", maxAge: SESSION_MAX_AGE_SECONDS, secure };
}

export function touchSessionCookies(response, req) {
  try {
    const session = req?.cookies?.get?.("aksrp_session")?.value;
    const token = req?.cookies?.get?.("discord_token")?.value; // legacy, pre-migration
    const user = req?.cookies?.get?.("discord_user")?.value;
    if (!session && !token && !user) return response;
    const opts = cookieOptsFor(req);
    if (session) response.cookies.set("aksrp_session", session, opts);
    if (token) response.cookies.set("discord_token", token, opts);
    if (user) response.cookies.set("discord_user", user, opts);
  } catch {}
  return response;
}
