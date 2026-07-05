import { NextRequest, NextResponse } from "next/server";
import { requireUserId } from "@/lib/auth";
import { toErrorResponse } from "@/lib/api-error";
import { calculateLandedCost, parseLandedCostInput } from "@/lib/landed-cost";

export async function POST(request: NextRequest) {
  try {
    await requireUserId();

    const body = await request.json().catch(() => null);
    const parsed = parseLandedCostInput(body);
    if (!parsed.ok) {
      return NextResponse.json(
        { error: { code: "invalid_input", message: parsed.error } },
        { status: 400 },
      );
    }

    const result = await calculateLandedCost(parsed.data);
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: "insufficient_data", message: result.error } },
        { status: 404 },
      );
    }

    return NextResponse.json(result.data);
  } catch (err) {
    return toErrorResponse(err);
  }
}
