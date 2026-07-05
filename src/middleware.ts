import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// Only these need auth — everything else (the marketing site, sign-in/up) is
// public by default rather than allowlisted, so new marketing pages don't
// need a middleware change to stay public.
const PROTECTED_PATHS = ["/dashboard", "/onboarding"];

// Lightweight cookie-presence check only — no DB hit, so this can run for
// every page request cheaply. The org-required redirect (which needs a real
// session lookup) happens server-side in dashboard/page.tsx / onboarding/page.tsx.
// API routes are excluded from the matcher below; they enforce their own
// auth via requireUserId()/getCurrentOrgAndUser() in src/lib/auth.ts and
// return the documented {error:{code,message}} JSON shape on failure.
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!PROTECTED_PATHS.some((path) => pathname.startsWith(path))) {
    return NextResponse.next();
  }

  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
  ],
};
