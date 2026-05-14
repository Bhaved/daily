import type { NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";

/**
 * Auth config shared between edge middleware and the full Node runtime.
 * The Drizzle adapter is added in auth.ts (Node-only).
 */
export const authConfig = {
  providers: [Google],
  pages: {
    signIn: "/signin",
  },
  session: { strategy: "jwt" },
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = !!auth?.user;
      const pathname = request.nextUrl.pathname;
      const isPublic =
        pathname === "/signin" ||
        pathname.startsWith("/api/auth") ||
        pathname.startsWith("/share/") ||
        pathname.startsWith("/_next") ||
        pathname === "/sw.js" ||
        pathname === "/favicon.ico" ||
        pathname === "/manifest.webmanifest";
      if (isPublic) return true;
      return isLoggedIn;
    },
    jwt({ token, user }) {
      if (user?.id) token.id = user.id;
      return token;
    },
    session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id as string;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
