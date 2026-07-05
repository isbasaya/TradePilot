import { Resend } from "resend";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { alerts } from "@/db/schema";
import { member, user } from "@/db/auth-schema";

// Resend's shared sandbox sender — works without a verified domain, fine for
// Phase 1. Swap for a verified domain address once one exists.
const FROM_ADDRESS = "TradePilot Alerts <onboarding@resend.dev>";

export async function sendAlertEmail(orgId: string, alert: typeof alerts.$inferSelect): Promise<void> {
  if (!process.env.RESEND_API_KEY) {
    console.warn(`[watcher] RESEND_API_KEY not set — skipping email for alert ${alert.id}.`);
    return;
  }

  const recipients = await db
    .select({ email: user.email })
    .from(member)
    .innerJoin(user, eq(member.userId, user.id))
    .where(eq(member.organizationId, orgId));
  if (recipients.length === 0) {
    console.warn(`[watcher] No users found for org ${orgId} — skipping email for alert ${alert.id}.`);
    return;
  }

  const resend = new Resend(process.env.RESEND_API_KEY);
  await resend.emails.send({
    from: FROM_ADDRESS,
    to: recipients.map((r) => r.email),
    subject: alert.headline,
    text: alert.body,
  });
}
