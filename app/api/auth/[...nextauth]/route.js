import NextAuth from "next-auth";
import DiscordProvider from "next-auth/providers/discord";

// ⚠️ HIER DEIN GEHEIMES SECRET EINTRAGEN (muss identisch zum Backend sein!)
const JWT_SECRET = "asrp_super_geheim_123"; 

const handler = NextAuth({
  providers: [
    DiscordProvider({
      clientId: process.env.DISCORD_CLIENT_ID,
      clientSecret: process.env.DISCORD_CLIENT_SECRET,
      authorization: { 
        params: { 
          scope: "identify email guilds members.read" 
        } 
      },
    }),
  ],
  secret: process.env.NEXTAUTH_SECRET || JWT_SECRET,
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account && profile) {
        token.discordId = profile.id;
        token.accessToken = account.access_token;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.discordId = token.discordId;
      session.accessToken = token.accessToken;
      return session;
    },
  },
});

export { handler as GET, handler as POST };