import { NextResponse } from "next/server";
import { getCurrentOrgAndUser } from "@/lib/auth";
import { toErrorResponse } from "@/lib/api-error";
import { deleteWatchlistItem } from "@/lib/watchlist-queries";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { org } = await getCurrentOrgAndUser();
    const { id } = await params;

    const deleted = await deleteWatchlistItem(org.id, id);
    if (!deleted) {
      return NextResponse.json(
        { error: { code: "not_found", message: "Watchlist item not found." } },
        { status: 404 },
      );
    }
    return NextResponse.json({ item: deleted });
  } catch (err) {
    return toErrorResponse(err);
  }
}
