import type { NextRequest, NextResponse } from "next/server";

/**
 * Marks a browser that has opened a page here before. Vercel's "Challenge search" firewall
 * rule stops the bots that go straight to /search, and skips anyone carrying this cookie so
 * readers don't see its black checkpoint screen. The rule matches the name and value, so
 * change them in both places (a new value puts everyone back through the check once).
 */
const VISITOR_COOKIE = "booksyde_visitor";
const VISITOR_VALUE = "1";

/** Pages only: not /search itself, which the cookie guards, nor API calls and analytics. */
const NOT_A_VISIT = /^\/(?:search|api|ingest)(?:\/|$)/;

export function markVisitor(request: NextRequest, response: NextResponse) {
  if (request.method !== "GET" || NOT_A_VISIT.test(request.nextUrl.pathname)) return;
  if (request.cookies.get(VISITOR_COOKIE)?.value === VISITOR_VALUE) return;
  response.cookies.set(VISITOR_COOKIE, VISITOR_VALUE, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}
