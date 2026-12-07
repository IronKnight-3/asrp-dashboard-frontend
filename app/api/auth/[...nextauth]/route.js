import NextAuth from "next-auth";
import DiscordProvider from "next-auth/providers/discord";

// Force Vercel to not cache this route
export const dynamic = "force-dynamic";

const GUILD_ID = "1459609014475166024";
const MANAGER_ROLE_ID = "1482023429719724225";
const STAFF_ROLE_ID = "1459609014865236034";

const handler = NextAuth({
  secret: process.env.NEXTAUTH_SECRET,
  // debug: true was removed, it printed your client secret into the Vercel logs
  // trustHost was removed, it is an Auth.js v5 option and does nothing in next-auth v4

  providers: [
    DiscordProvider({
      clientId: process.env.DISCORD_CLIENT_ID,
      clientSecret: process.env.DISCORD_CLIENT_SECRET,
      // Fixes "issuer must be configured on the issuer" (RFC 9207 `iss` parameter).
      // Verified in the browser: Discord's callback URL contains iss=https://discord.com
      issuer: "https://discord.com",
      authorization: {
        params: { scope: "identify guilds guilds.members.read" },
      },
    }),
  ],

  callbacks: {
    async redirect({ url, baseUrl }) {
      // Relative URLs stay on this site
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      // Absolute URLs are only allowed if they point to this site
      try {
        if (new URL(url).origin === baseUrl) return url;
      } catch (e) {
        // invalid URL, fall through
      }
      return baseUrl;
    },

    async jwt({ token, account }) {
      // `account` is only present on the initial sign-in
      if (account) {
        token.accessToken = account.access_token;
        try {
          const res = await fetch(
            `https://discord.com/api/users/@me/guilds/${GUILD_ID}/member`,
            { headers: { Authorization: `Bearer ${account.access_token}` } }
          );
          if (res.ok) {
            const member = await res.json();
            token.roles = member.roles || [];
            token.isManager = token.roles.includes(MANAGER_ROLE_ID);
            token.isStaff = token.roles.includes(STAFF_ROLE_ID);
          } else {
            token.roles = [];
            token.isManager = false;
            token.isStaff = false;
          }
        } catch (e) {
          token.roles = [];
          token.isManager = false;
          token.isStaff = false;
        }
      }
      return token;
    },

    async session({ session, token }) {
      session.accessToken = token.accessToken;
      session.user.isManager = token.isManager ?? false;
      session.user.isStaff = token.isStaff ?? false;
      return session;
    },
  },
});

export { handler as GET, handler as POST };