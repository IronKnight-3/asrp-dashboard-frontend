// Sliding 3-day login memory: the discord_user / discord_token cookies
// are re-issued with a fresh 3-day maxAge on every visit (middleware on
// page loads, plus the proxy/me/session routes for in-app activity).
// Visiting the site at least once every 3 days keeps you signed in;
// 3 days without a visit lets the cookies expire and you log in again.
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 3;

export function touchSessionCookies(response, req) {
  try {
    const token = req?.cookies?.get?.("discord_token")?.value;
    const user = req?.cookies?.get?.("discord_user")?.value;
    if (!token && !user) return response;
    const proto = req?.headers?.get?.("x-forwarded-proto") || "";
    const secure = proto.startsWith("https") || String(req?.url || "").startsWith("https://");
    const opts = { httpOnly: true, sameSite: "lax", path: "/", maxAge: SESSION_MAX_AGE_SECONDS, secure };
    if (token) response.cookies.set("discord_token", token, opts);
    if (user) response.cookies.set("discord_user", user, opts);
  } catch {}
  return response;
}
