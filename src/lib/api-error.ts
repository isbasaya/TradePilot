import { NextResponse } from "next/server";
import { UnauthenticatedError, NoActiveOrgError } from "@/lib/auth";

// Shared mapping to the API contract's error shape (docs/DESIGN.md):
// {error: {code, message}} with standard HTTP codes.
export function toErrorResponse(err: unknown): NextResponse {
  if (err instanceof UnauthenticatedError) {
    return NextResponse.json(
      { error: { code: "unauthenticated", message: err.message } },
      { status: 401 },
    );
  }
  if (err instanceof NoActiveOrgError) {
    return NextResponse.json(
      { error: { code: "no_active_org", message: err.message } },
      { status: 403 },
    );
  }
  console.error(err);
  return NextResponse.json(
    { error: { code: "internal_error", message: "Unexpected error" } },
    { status: 500 },
  );
}
