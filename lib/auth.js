export function getUserFromCookies(cookies) {
  const userCookie = cookies.get('discord_user');
  if (!userCookie) return null;
  try {
    return JSON.parse(userCookie.value);
  } catch {
    return null;
  }
}

export function getTokenFromCookies(cookies) {
  return cookies.get('aksrp_session')?.value || cookies.get('discord_token')?.value || null;
}