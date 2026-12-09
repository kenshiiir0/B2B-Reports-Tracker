import { redirect } from "next/navigation";

// The password form now lives on My profile (/account).
export default function OldPasswordPage() {
  redirect("/account#password");
}
