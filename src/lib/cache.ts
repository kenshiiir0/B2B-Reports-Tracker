import { unstable_cache } from "next/cache";

/**
 * Tracker numbers change only when someone syncs Zoho, logs a call, saves a CMT/target or changes a setting.
 * So database reads are cached on the server and every write clears this one tag
 * (updateTag in server actions, revalidateTag in the sync route). Switching pages then skips the
 * ~300 ms round trip to Neon. `revalidate` is a safety net for writes made outside the app
 * (e.g. `npm run sync` from a terminal): at most 5 minutes stale.
 *
 * Cached results go through JSON: Dates come back as strings, Maps are not allowed.
 */
export const DATA_TAG = "tracker-data";

export function cached<A extends unknown[], R>(name: string, fn: (...args: A) => Promise<R>) {
  return unstable_cache(fn, [name], { tags: [DATA_TAG], revalidate: 300 });
}
