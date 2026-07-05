import { NextRequest, NextResponse } from "next/server";
import { getCurrentOrgAndUser } from "@/lib/auth";
import { toErrorResponse } from "@/lib/api-error";
import { listAlertsForOrg } from "@/lib/alert-queries";

export async function GET(request: NextRequest) {
  try {
    const { org } = await getCurrentOrgAndUser();

    const statusParam = request.nextUrl.searchParams.get("status");
    const status = statusParam === "acked" || statusParam === "unacked" ? statusParam : undefined;
    const sinceParam = request.nextUrl.searchParams.get("since");
    const since = sinceParam ? new Date(sinceParam) : undefined;

    const items = await listAlertsForOrg(org.id, { status, since });
    return NextResponse.json({ alerts: items });
  } catch (err) {
    return toErrorResponse(err);
  }
}
