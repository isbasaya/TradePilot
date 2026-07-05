import { NextRequest, NextResponse } from "next/server";
import { requireUserId } from "@/lib/auth";
import { toErrorResponse } from "@/lib/api-error";
import { getLatestTariffRates } from "@/lib/tariff-queries";

export async function GET(request: NextRequest) {
  try {
    await requireUserId();

    const hsCode = request.nextUrl.searchParams.get("hs_code")?.trim();
    if (!hsCode) {
      return NextResponse.json(
        { error: { code: "missing_hs_code", message: "hs_code query param is required" } },
        { status: 400 },
      );
    }
    const rateCategory = request.nextUrl.searchParams.get("rate_category")?.trim() || undefined;

    const rates = await getLatestTariffRates(hsCode, rateCategory);
    return NextResponse.json({
      hsCode,
      rates: rates.map((r) => ({
        rateCategory: r.rateCategory,
        rateType: r.rateType,
        rateValue: Number(r.rateValue),
        source: r.source,
        snapshotDate: r.snapshotDate.toISOString(),
      })),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
