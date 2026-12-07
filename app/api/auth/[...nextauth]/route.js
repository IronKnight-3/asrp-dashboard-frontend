import NextAuth from "next-auth";
import DiscordProvider from "next-auth/providers/discord";

const GUILD_ID = "1459609014475166024"; 
const MANAGER_ROLE_ID = "1482023429719724225"; 
const STAFF_ROLE_ID = "1459609014865236034"; 

const handler = NextAuth({
  // 1. Force NextAuth to use your production URL
  url: process.env.NEXTAUTH_URL,
  
  // 2. Explicitly pass the secret
  secret: process.env.NEXTAUTH_SECRET,
  
  // 3. Enable debug logs so we can see the exact error if it fails again
  debug: true,
  
  // 4. Fix the "State Cookie Missing" issue on Vercel
  useSecureCookies: true,
  cookies: {
    state: {
      name: "__Secure-next-auth.state",
      options: { httpOnly: true, sameSite: "lax", path: "/", secure: true },
    },
    pkceCodeVerifier: {
      name: "__Secure-next-auth.pkce.code_verifier",
      options: { httpOnly: true, sameSite: "lax", path: "/", secure: true },
    },
  },

  providers: [
    DiscordProvider({
      clientId: process.env.DISCORD_CLIENT_ID,
      clientSecret: process.env.DISCORD_CLIENT_SECRET,
      authorization: { params: { scope: 'identify guilds guilds.members.read' } },
    }),
  ],

  callbacks: {
    // 5. Force the redirect callback to use your production URL
    async redirect({ url, baseUrl }) {
      if (url.startsWith("/")) {
        return `${process.env.NEXTAUTH_URL}${url}`;
      }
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