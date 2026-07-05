import { NextResponse } from "next/server";
import { requireUserId } from "@/lib/auth";
import { toErrorResponse } from "@/lib/api-error";
import { runWatcher } from "@/lib/watcher";

// Manual trigger for demoing the alert pipeline on demand (docs/DESIGN.md
// API contract). Re-runs the diff/draft/alert/email watcher against
// already-ingested data — it does not re-pull external APIs, since the
// nightly cron's full Comtrade/WITS/Frankfurter pull takes several minutes
// and would defeat the point of an on-demand demo trigger.
export async function POST() {
  try {
    await requireUserId();
    const summary = await runWatcher();
    return NextResponse.json(summary);
  } catch (err) {
    return toErrorResponse(err);
  }
}
