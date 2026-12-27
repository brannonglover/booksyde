import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { markVisitor } from "@/lib/visitor";

export async function proxy(request: NextRequest) {
  // skipTrailingSlashRedirect keeps PostHog's /ingest/ paths intact, but it also lets
  // /books/x/ serve the same page as /books/x — a duplicate in Google's eyes. Fold those.
  const { pathname } = request.nextUrl;
  if (pathname.length > 1 && pathname.endsWith("/") && !pathname.startsWith("/ingest/")) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.replace(/\/+$/, "") || "/";
    return NextResponse.redirect(url, 308);
  }
  const response = await updateSession(request);
  markVisitor(request, response);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
