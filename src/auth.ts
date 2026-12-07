import NextAuth, { CredentialsSignin, type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, s } from "@/db";
import type { Role } from "@/db/schema";
import { isTargetEditor } from "@/lib/target-editors";

declare module "next-auth" {
  interface Session {
    user: { userId: number; role: Role; shortName: string; mustChangePassword: boolean } & DefaultSession["user"];
  }
  interface User {
    role?: Role;
    shortName?: string;
    mustChangePassword?: boolean;
  }
}

/** Wrong-password lockout: this many failures in a row lock the account for LOCK_MINUTES. */
export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;

/** Thrown while an account is locked; the login page shows "locked" instead of "wrong password". */
class AccountLocked extends CredentialsSignin {
  code = "locked";
}

/** Where a signed-in user must stay until they pick their own password. */
export const CHANGE_PASSWORD_PATH = "/account/password";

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
        if (u.lockedUntil && u.lockedUntil > new Date()) throw new AccountLocked();

        if (!(await bcrypt.compare(parsed.data.password, u.passwordHash))) {
          // count the failure in one statement (no read-then-write race); the 5th one locks and restarts the count
          const [after] = await db()
            .update(s.users)
            .set({
              failedLogins: sql`case when ${s.users.failedLogins} + 1 >= ${MAX_FAILED_LOGINS} then 0 else ${s.users.failedLogins} + 1 end`,
              lockedUntil: sql`case when ${s.users.failedLogins} + 1 >= ${MAX_FAILED_LOGINS} then now() + make_interval(mins => ${LOCK_MINUTES}) else ${s.users.lockedUntil} end`,
            })
            .where(eq(s.users.id, u.id))
            .returning({ lockedUntil: s.users.lockedUntil });
          if (after?.lockedUntil && after.lockedUntil > new Date()) throw new AccountLocked();
          return null;
        }

        if (u.failedLogins > 0 || u.lockedUntil) {
          await db().update(s.users).set({ failedLogins: 0, lockedUntil: null }).where(eq(s.users.id, u.id));
        }
        return {
          id: String(u.id), name: u.fullName, email: u.email, role: u.role, shortName: u.shortName,
          mustChangePassword: u.mustChangePassword,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.uid = Number(user.id);
        token.role = user.role;
        token.shortName = user.shortName;
        token.mustChangePassword = !!user.mustChangePassword;
      }
      return token;
    },
    session({ session, token }) {
      session.user.userId = token.uid as number;
      session.user.role = token.role as Role;
      session.user.shortName = token.shortName as string;
      session.user.mustChangePassword = !!token.mustChangePassword;
      return session;
    },
    /** Route-level RBAC, evaluated in proxy.ts. Data-level checks live in lib/rbac.ts. */
    authorized({ auth, request }) {
      const path = request.nextUrl.pathname;
      if (path.startsWith("/login") || path.startsWith("/api/cron/")) return true; // cron routes check CRON_SECRET
      const role = auth?.user?.role;
      if (!role) return false; // -> redirect to /login
      // a temporary password must be replaced before anything else can be opened
      if (auth?.user?.mustChangePassword && path !== CHANGE_PASSWORD_PATH) {
        if (path.startsWith("/api/")) return Response.json({ error: "Change your password first" }, { status: 403 });
        return Response.redirect(new URL(CHANGE_PASSWORD_PATH, request.nextUrl));
      }
      let ok = true;
      if (path.startsWith("/admin") || path.startsWith("/api/zoho") || path.startsWith("/api/export")) ok = role === "admin";
      else if (path.startsWith("/targets")) ok = role === "admin" || isTargetEditor(auth?.user?.userId);
      else if (path.startsWith("/team")) ok = role === "admin";
      else if (path.startsWith("/me") || path.startsWith("/calls")) ok = role === "rep";
      if (ok) return true;
      if (path.startsWith("/api/")) return Response.json({ error: "Forbidden" }, { status: 403 });
      const home = role === "admin" ? "/admin" : "/me";
      return Response.redirect(new URL(home, request.nextUrl));
    },
  },
});
