/**
 * Who may change targets: the user ids in TARGET_EDITOR_USER_IDS (comma-separated, set in .env.local
 * and on Vercel). Kept out of the code because the repo is public. Everyone else with access to
 * /targets (admin, HR) sees them read-only. Empty = nobody can edit.
 */
export function targetEditorIds(): number[] {
  return (process.env.TARGET_EDITOR_USER_IDS ?? "")
    .split(",")
    .map((x) => Number(x.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
}

export const isTargetEditor = (userId: number | null | undefined) => userId != null && targetEditorIds().includes(userId);
