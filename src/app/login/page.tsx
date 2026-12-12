import { redirect } from "next/navigation";
import { AuthError, CredentialsSignin } from "next-auth";
import { signIn } from "@/auth";
import { PasswordInput } from "@/components/password-input";
import { Brand } from "@/components/navigation-links";
import { Button, Input, Label } from "@/components/ui";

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
    <div className="mx-auto grid min-h-[calc(100dvh-3rem)] w-full max-w-5xl items-center sm:min-h-[calc(100dvh-4rem)]">
      <div className="grid overflow-hidden rounded-3xl border border-line bg-white shadow-[0_20px_70px_-30px_#32245155] md:grid-cols-[1fr_1fr]">
        <div className="sign-in-art flex flex-col justify-between gap-10 overflow-hidden p-6 text-white md:min-h-[36rem] md:p-10">
          <Brand href="/login" tone="dark" />
          <div className="hidden md:block">
            <h2 className="max-w-[13ch] text-4xl leading-[1.08] font-bold tracking-tight lg:text-5xl">Sales performance, week by week.</h2>
            <p className="mt-4 max-w-64 text-sm leading-6 text-[#e0d3fa]">Review revenue, track monthly targets, and log customer calls.</p>
          </div>
          <div aria-hidden="true" className="hidden h-32 items-end gap-3 border-b border-white/25 md:flex">
            {[25, 42, 34, 57, 50, 70, 64, 88, 100].map((height, index) => (
              <span key={height} className={`flex-1 rounded-t-md ${index === 8 ? "bg-[#d9c8ff]" : "bg-[#bda2ff]/35"}`} style={{ height: `${height}%` }} />
            ))}
          </div>
        </div>
        <div className="flex flex-col justify-center p-6 sm:p-10 lg:p-14">
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Sign in</h1>
          <p className="mt-2 mb-7 text-sm text-slate-600">Use your work email to access the tracker.</p>
          <form action={login} className="space-y-5">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" required autoComplete="username" />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <PasswordInput id="password" name="password" required autoComplete="current-password" />
            </div>
            {changed && !error && <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Password changed. Sign in with your new password.</p>}
            {error && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
                {error === "locked" ? "Too many incorrect passwords. Try again in 15 minutes."
                  : error === "inactive" ? "Your account is inactive. Contact your super admin."
                  : "The email or password is incorrect."}
              </p>
            )}
            <Button className="min-h-11 w-full">Sign in</Button>
          </form>
        </div>
      </div>
    </div>
  );
}
