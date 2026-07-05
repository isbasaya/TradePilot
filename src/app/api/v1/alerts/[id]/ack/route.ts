import { NextResponse } from "next/server";
import { getCurrentOrgAndUser } from "@/lib/auth";
import { toErrorResponse } from "@/lib/api-error";
import { ackAlertForOrg } from "@/lib/alert-queries";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { org } = await getCurrentOrgAndUser();
    const { id } = await params;

    const acked = await ackAlertForOrg(org.id, id);
    if (!acked) {
      return NextResponse.json(
        { error: { code: "not_found", message: "Alert not found." } },
        { status: 404 },
      );
    }
    return NextResponse.json({ alert: acked });
  } catch (err) {
    return toErrorResponse(err);
  }
}
