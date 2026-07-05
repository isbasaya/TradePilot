import { NextRequest, NextResponse } from "next/server";
import { getCurrentOrgAndUser } from "@/lib/auth";
import { toErrorResponse } from "@/lib/api-error";
import { createWatchlistItem, listWatchlistItems, parseWatchlistItemInput } from "@/lib/watchlist-queries";

export async function GET() {
  try {
    const { org } = await getCurrentOrgAndUser();
    const items = await listWatchlistItems(org.id);
    return NextResponse.json({ items });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { org } = await getCurrentOrgAndUser();

    const body = await request.json().catch(() => null);
    const parsed = parseWatchlistItemInput(body);
    if (!parsed.ok) {
      return NextResponse.json(
        { error: { code: "invalid_input", message: parsed.error } },
        { status: 400 },
      );
    }

    const item = await createWatchlistItem(org.id, parsed.data);
    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
