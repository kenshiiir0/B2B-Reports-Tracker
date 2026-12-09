import { NextResponse } from "next/server";
import { sendProgressEmail } from "@/lib/progress-email";

export const maxDuration = 60;

/**
 * Progress email at 12:00 nn and 4:00 pm Manila (vercel.json: 04:00 and 08:00 UTC). Vercel sends
 * "Authorization: Bearer <CRON_SECRET>". Sends once per slot, only when switched on (Setup > Sent Emails).
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await sendProgressEmail({ kind: "scheduled" });
  return NextResponse.json(result, { status: result.status === "failed" ? 500 : 200 });
}
