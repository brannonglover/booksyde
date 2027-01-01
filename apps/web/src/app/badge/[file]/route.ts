import { badge, type BadgeStyle, BADGES } from "@/lib/promo";

/*
 * /badge/light.png and /badge/dark.png: "Follow me on Booksyde". Authors' own
 * websites and newsletters show these from here, so the addresses mustn't change.
 */

export function generateStaticParams() {
  return Object.keys(BADGES).map((style) => ({ file: `${style}.png` }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const style = (await params).file.replace(/\.png$/, "");
  if (!Object.hasOwn(BADGES, style)) return new Response("Not found", { status: 404 });
  return badge(style as BadgeStyle, { "Cache-Control": "public, max-age=86400" });
}
