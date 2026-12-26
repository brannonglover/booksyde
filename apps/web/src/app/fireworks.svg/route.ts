import { fireworksSvg } from "@booksyde/theme";

/*
 * GET → New Year's strip of fireworks (see fireworksArt in @booksyde/theme), as
 * an SVG the page lays end to end with CSS (components/fireworks.tsx:
 * FireworksStrip). It never changes between deploys: cache it hard.
 */
export function GET() {
  return new Response(fireworksSvg(), {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400, s-maxage=31536000" },
  });
}
