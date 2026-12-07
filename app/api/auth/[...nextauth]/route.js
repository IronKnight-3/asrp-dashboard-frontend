import NextAuth from "next-auth";
import DiscordProvider from "next-auth/providers/discord";

// CRITICAL: Force Vercel to not cache this route
export const dynamic = 'force-dynamic';

const GUILD_ID = "1459609014475166024"; 
const MANAGER_ROLE_ID = "1482023429719724225"; 
const STAFF_ROLE_ID = "1459609014865236034"; 

const handler = NextAuth({
  trustHost: true, // CRITICAL for Vercel
  secret: process.env.NEXTAUTH_SECRET,
  debug: true,
  providers: [
    DiscordProvider({
      clientId: process.env.DISCORD_CLIENT_ID,
      clientSecret: process.env.DISCORD_CLIENT_SECRET,
      authorization: { params: { scope: 'identify guilds guilds.members.read' } },
    }),
  ],
  callbacks: {
    async redirect({ url, baseUrl }) {
      if (url.startsWith("/")) return `${process.env.NEXTAUTH_URL}${url}`;
      return url;
    },
    async jwt({ token, account }) {
      if (account) {
        token.accessToken = account.access_token;
        try {
          const res = await fetch(`https://discord.com/api/users/@me/guilds/${GUILD_ID}/member`, {
            headers: { Authorization: `Bearer ${account.access_token}` }
          });
          if (res.ok) {
            const member = await res.json();
            token.roles = member.roles || [];
            token.isManager = token.roles.includes(MANAGER_ROLE_ID);
            token.isStaff = token.roles.includes(STAFF_ROLE_ID);
          } else {
            token.isManager = false;
            token.isStaff = false;
          }
        } catch (e) {
          token.isManager = false;
          token.isStaff = false;
        }
      }
      return token;
    },
    async session({ session, token }) {
      session.accessToken = token.accessToken;
      session.user.isManager = token.isManager;
      session.user.isStaff = token.isStaff;
      return session;
    },
  },
});

export { handler as GET, handler as POST };