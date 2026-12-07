import { activeReps } from "@/lib/metrics";
import { RepFilter } from "./rep-filter";

/** Loads the rep list on its own, so the page's main list doesn't wait for it. */
export async function RepFilterLoader(props: { value: string; extra?: { value: string; label: string }[] }) {
  return <RepFilter reps={await activeReps()} {...props} />;
}
