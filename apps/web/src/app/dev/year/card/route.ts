import { yearCard } from "@/lib/year-card";
import { sampleYear } from "../sample";

/** Development only: the shareable picture for a made-up year. /dev/year/card?books=24 (&so-far for an unfinished one) */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  if (process.env.NODE_ENV === "production") return new Response("Not found", { status: 404 });
  return yearCard(await sampleYear(Number(params.get("books")) || 24, !params.has("so-far")), { "Cache-Control": "no-store" });
}
