import { NextRequest, NextResponse } from "next/server";
import { requireUserId } from "@/lib/auth";
import { toErrorResponse } from "@/lib/api-error";
import { searchHsCodes } from "@/lib/tariff-queries";

export async function GET(request: NextRequest) {
  try {
    await requireUserId();

    const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
    if (q.length < 2) {
      return NextResponse.json({ results: [] });
    }

    const results = await searchHsCodes(q);
    return NextResponse.json({ results });
  } catch (err) {
    return toErrorResponse(err);
  }
}
