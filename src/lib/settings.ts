import { eq } from "drizzle-orm";
import { db, s } from "@/db";

export const SETTING_KEYS = {
  excludeUnsuccessfulCalls: "exclude_unsuccessful_calls",
} as const;

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const [row] = await db().select().from(s.appSettings).where(eq(s.appSettings.key, key)).limit(1);
  return row ? (row.value as T) : fallback;
}

export async function setSetting(key: string, value: unknown) {
  await db()
    .insert(s.appSettings)
    .values({ key, value })
    .onConflictDoUpdate({ target: s.appSettings.key, set: { value } });
}
