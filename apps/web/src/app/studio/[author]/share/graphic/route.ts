import type { NextRequest } from "next/server";
import { promoFileName, promoGraphic, type Shape, SHAPES } from "@/lib/promo";
import { shareTarget } from "../target";

/** A picture to post, in one of SHAPES; ?download=1 saves it rather than showing it. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ author: string }> }) {
  const query = request.nextUrl.searchParams;
  const { author, book } = await shareTarget((await params).author, query.get("book"));
  const asked = query.get("shape") ?? "";
  const shape: Shape = Object.hasOwn(SHAPES, asked) ? (asked as Shape) : "square";
  return promoGraphic(author, book, shape, {
    // Long enough that saving one doesn't draw it again, short enough that a new cover shows.
    "Cache-Control": "private, max-age=300",
    ...(query.has("download") ? { "Content-Disposition": `attachment; filename="${promoFileName(author, book)}-${shape}.png"` } : {}),
  });
}
