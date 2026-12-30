import type { NextRequest } from "next/server";
import { promoFileName, promoUrl, qrPng, qrSvg } from "@/lib/promo";
import { shareTarget } from "../target";

/** The QR code to download: ?as=svg for printers, else a PNG. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ author: string }> }) {
  const query = request.nextUrl.searchParams;
  const { author, book } = await shareTarget((await params).author, query.get("book"));
  const svg = query.get("as") === "svg";
  const url = promoUrl(author, book);
  return new Response(svg ? qrSvg(url) : new Uint8Array(await qrPng(url)), {
    headers: {
      "Content-Type": svg ? "image/svg+xml" : "image/png",
      "Content-Disposition": `attachment; filename="${promoFileName(author, book)}-qr.${svg ? "svg" : "png"}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
