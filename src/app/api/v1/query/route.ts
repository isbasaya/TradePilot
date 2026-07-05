import { NextRequest, NextResponse } from "next/server";
import { getCurrentOrgAndUser } from "@/lib/auth";
import { toErrorResponse } from "@/lib/api-error";
import { NlQueryNotConfiguredError, runNlQuery } from "@/lib/nl-query/run-query";

export async function POST(request: NextRequest) {
  try {
    const { user } = await getCurrentOrgAndUser();

    const body = await request.json().catch(() => null);
    const question = body && typeof body.question === "string" ? body.question.trim() : "";
    if (!question) {
      return NextResponse.json(
        { error: { code: "invalid_input", message: "question is required." } },
        { status: 400 },
      );
    }

    const result = await runNlQuery(question, user.id);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof NlQueryNotConfiguredError) {
      return NextResponse.json(
        { error: { code: "not_configured", message: err.message } },
        { status: 503 },
      );
    }
    return toErrorResponse(err);
  }
}
