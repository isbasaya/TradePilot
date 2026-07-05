import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { auth as betterAuth } from "@/lib/better-auth";
import { db } from "@/db";
import { member, organization } from "@/db/auth-schema";

export class UnauthenticatedError extends Error {}
export class NoActiveOrgError extends Error {}

async function getSession() {
  return betterAuth.api.getSession({ headers: await headers() });
}

/**
 * Resolves the signed-in user's active-organization context. Unlike the
 * Clerk version this replaced, there's no external sync step — Better Auth's
 * session already points at rows in our own Postgres.
 */
export async function getCurrentOrgAndUser() {
  const session = await getSession();
  if (!session) {
    throw new UnauthenticatedError("No signed-in user");
  }

  let activeOrgId = session.session.activeOrganizationId;

  if (!activeOrgId) {
    // A brand-new session (e.g. right after signing back in) doesn't carry
    // over the user's org even if they already belong to one — pick their
    // first membership rather than forcing them through onboarding again.
    const [existingMembership] = await db
      .select({ organizationId: member.organizationId })
      .from(member)
      .where(eq(member.userId, session.user.id))
      .limit(1);

    if (existingMembership) {
      await betterAuth.api.setActiveOrganization({
        headers: await headers(),
        body: { organizationId: existingMembership.organizationId },
      });
      activeOrgId = existingMembership.organizationId;
    }
  }

  if (!activeOrgId) {
    throw new NoActiveOrgError("User has no active organization");
  }

  const [org] = await db.select().from(organization).where(eq(organization.id, activeOrgId));
  if (!org) {
    throw new NoActiveOrgError("Active organization no longer exists");
  }

  return { org, user: session.user };
}

/**
 * For routes that need a signed-in user but not org-scoped data (e.g. tariff
 * lookups, the landed-cost calculator) — avoids forcing org selection on
 * endpoints that have no org-scoped state to attach to.
 */
export async function requireUserId(): Promise<string> {
  const session = await getSession();
  if (!session) {
    throw new UnauthenticatedError("No signed-in user");
  }
  return session.user.id;
}

export async function requireOrgId(): Promise<string> {
  const { org } = await getCurrentOrgAndUser();
  return org.id;
}
