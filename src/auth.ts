import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, s } from "@/db";
import type { Role } from "@/db/schema";
import { isTargetEditor } from "@/lib/target-editors";

declare module "next-auth" {
  interface Session {
    user: { userId: number; role: Role; shortName: string } & DefaultSession["user"];
  }
  interface User {
    role?: Role;
    shortName?: string;
  }
}

const credentialsSchema = z.object({ email: z.string().email(), password: z.string().min(1) });

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 },
  pages: { signIn: "/login" },
  trustHost: true,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;
        const [u] = await db()
          .select()
          .from(s.users)
          .where(eq(s.users.email, parsed.data.email.toLowerCase()))
          .limit(1);
        if (!u || !u.isActive) return null;
        if (!(await bcrypt.compare(parsed.data.password, u.passwordHash))) return null;
        return { id: String(u.id), name: u.fullName, email: u.email, role: u.role, shortName: u.shortName };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.uid = Number(user.id);
        token.role = user.role;
        token.shortName = user.shortName;
      }
      return token;
    },
    session({ session, token }) {
      session.user.userId = token.uid as number;
      session.user.role = token.role as Role;
      session.user.shortName = token.shortName as string;
      return session;
    },
    /** Route-level RBAC, evaluated in proxy.ts. Data-level checks live in lib/rbac.ts. */
    authorized({ auth, request }) {
      const path = request.nextUrl.pathname;
      if (path.startsWith("/login") || path.startsWith("/api/cron/")) return true; // cron routes check CRON_SECRET
      const role = auth?.user?.role;
      if (!role) return false; // -> redirect to /login
      let ok = true;
      if (path.startsWith("/admin") || path.startsWith("/api/zoho") || path.startsWith("/api/export")) ok = role === "admin";
      else if (path.startsWith("/targets")) ok = role === "admin" || role === "hr" || isTargetEditor(auth?.user?.userId);
      else if (path.startsWith("/team")) ok = role === "admin" || role === "hr";
      else if (path.startsWith("/me") || path.startsWith("/calls")) ok = role === "rep";
      if (ok) return true;
      if (path.startsWith("/api/")) return Response.json({ error: "Forbidden" }, { status: 403 });
      const home = role === "admin" ? "/admin" : role === "hr" ? "/team/values" : "/me";
      return Response.redirect(new URL(home, request.nextUrl));
    },
  },
});
