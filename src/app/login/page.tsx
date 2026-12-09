import { redirect } from "next/navigation";
import { AuthError, CredentialsSignin } from "next-auth";
import { signIn } from "@/auth";
import { PasswordInput } from "@/components/password-input";
import { Button, Card, Input, Label } from "@/components/ui";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; changed?: string }> }) {
  const { error, changed } = await searchParams;

  async function login(formData: FormData) {
    "use server";
    try {
      await signIn("credentials", {
        email: formData.get("email"),
        password: formData.get("password"),
        redirectTo: "/",
      });
    } catch (e) {
      if (e instanceof CredentialsSignin && e.code === "locked") redirect("/login?error=locked");
      if (e instanceof AuthError) redirect("/login?error=1");
      throw e; // NEXT_REDIRECT on success
    }
  }

  return (
    <div className="mx-auto mt-16 max-w-sm">
      <Card className="p-6">
        <h1 className="text-xl font-semibold">Sign in</h1>
        <p className="mb-6 mt-1 text-sm text-slate-500">B2B Sales Tracker</p>
        <form action={login} className="space-y-4">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" required autoComplete="username" />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <PasswordInput id="password" name="password" required autoComplete="current-password" />
          </div>
          {changed && !error && <p className="text-sm text-teal-700">Password changed. Sign in with your new password.</p>}
          {error === "locked" && (
            <p className="text-sm text-red-600">Too many wrong passwords. This account is locked for 15 minutes; try again later.</p>
          )}
          {error === "inactive" && <p className="text-sm text-red-600">This account has been switched off. Ask the super admin.</p>}
          {error && error !== "locked" && error !== "inactive" && <p className="text-sm text-red-600">Wrong email or password.</p>}
          <Button className="w-full">Sign in</Button>
        </form>
      </Card>
    </div>
  );
}
