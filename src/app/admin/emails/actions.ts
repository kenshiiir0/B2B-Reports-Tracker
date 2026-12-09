"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, s } from "@/db";
import { requireSuperadmin } from "@/lib/rbac";
import { saveEmailSettings, sendProgressEmail, type SendResult } from "@/lib/progress-email";

// Sent Emails: super admin only. Every action checks that again on the server.

export type SettingsState = { error?: string; saved?: boolean };
export type SendState = { result?: SendResult };

const ids = (v: FormDataEntryValue[]) => [...new Set(v.map(Number).filter((n) => Number.isInteger(n) && n > 0))];

export async function saveSettings(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  await requireSuperadmin();
  const toUserIds = ids(formData.getAll("to"));
  const ccUserIds = ids(formData.getAll("cc")).filter((id) => !toUserIds.includes(id));
  const enabled = formData.get("enabled") === "on";
  if (enabled && !toUserIds.length) return { error: "Choose who the email goes to before switching it on." };
  await saveEmailSettings({ enabled, toUserIds, ccUserIds });
  revalidatePath("/admin/emails");
  return { saved: true };
}

export async function sendTest(): Promise<SendState> {
  const me = await requireSuperadmin();
  const [u] = await db().select({ email: s.users.email, workEmail: s.users.workEmail }).from(s.users).where(eq(s.users.id, me.id)).limit(1);
  const result = await sendProgressEmail({ kind: "test", triggeredBy: me.id, testTo: u ? u.workEmail || u.email : undefined });
  revalidatePath("/admin/emails");
  return { result };
}

export async function sendNow(): Promise<SendState> {
  const me = await requireSuperadmin();
  const result = await sendProgressEmail({ kind: "manual", triggeredBy: me.id });
  revalidatePath("/admin/emails");
  return { result };
}
