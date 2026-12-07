import { SUPPORT_EMAIL, siteUrl } from "@/lib/site";
import { renderWelcome } from "@/lib/welcome-email";

/*
 * Development only: the welcome letter as a new reader would get it, without
 * sending anything. ?name=Sam to greet someone (empty for a plain hello),
 * &date=2026-12-20 for another season's dressing, &format=text for the plain-text part.
 */
export function GET(request: Request) {
  if (process.env.NODE_ENV === "production") return new Response("Not found", { status: 404 });
  const params = new URL(request.url).searchParams;
  const date = params.get("date");
  const { subject, html, text } = renderWelcome({
    name: params.has("name") ? params.get("name") || null : "Sam",
    siteUrl,
    supportEmail: SUPPORT_EMAIL,
    date: date ? new Date(`${date}T12:00:00`) : undefined,
  });
  if (params.get("format") === "text") return new Response(`Subject: ${subject}\n\n${text}`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
