import "server-only";

import { authorPath, type AuthorBook, type AuthorPage, promoPath } from "@booksyde/shared";
import { mixHex, palette } from "@booksyde/theme";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { renderSVG } from "uqr";
import { siteUrl } from "./site";

/*
 * What authors share: links, QR codes, pictures for social media, and the badge
 * for their website. All drawn from the catalogue, so there's nothing to design
 * and nothing to keep up to date.
 */

/** Where a QR code, badge or copied link goes: a page of ours, marked as the author's (components/promo-visit.tsx). */
export function promoUrl(author: AuthorPage, book?: AuthorBook | null) {
  return siteUrl + promoPath(book ? `/books/${book.id}` : authorPath(author), author);
}

/** "jane-doe-the-long-way-home": the start of a download's name. */
export function promoFileName(author: AuthorPage, book?: AuthorBook | null) {
  const plain = (s: string) => s.normalize("NFD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "-").toLowerCase().slice(0, 60);
  return [plain(author.name), book ? plain(book.title) : ""].filter(Boolean).join("-") || "booksyde";
}

/** A QR code with the quiet border scanners need. SVG for printers, a big PNG for everything else. */
export function qrSvg(url: string) {
  return renderSVG(url, { ecc: "M", border: 4, blackColor: palette.ink, whiteColor: "#FFFFFF" });
}
export function qrPng(url: string) {
  return sharp(Buffer.from(qrSvg(url)), { density: 300 }).resize(1200, 1200, { kernel: "nearest" }).png().toBuffer();
}

export const SHAPES = {
  square: { width: 1080, height: 1080, label: "Square", use: "Instagram and Facebook posts" },
  story: { width: 1080, height: 1920, label: "Story", use: "Instagram, Facebook and TikTok stories" },
  wide: { width: 1200, height: 630, label: "Wide", use: "Newsletters, X, Bluesky and Threads" },
} as const;
export type Shape = keyof typeof SHAPES;

async function fonts() {
  // Spelled out in full, so the build sees them and sends them along.
  const [regular, italic] = await Promise.all([
    readFile(join(process.cwd(), "assets/InstrumentSerif-Regular.ttf")),
    readFile(join(process.cwd(), "assets/InstrumentSerif-Italic.ttf")),
  ]);
  return [
    { name: "Instrument Serif", data: regular, weight: 400 as const, style: "normal" as const },
    { name: "Instrument Serif", data: italic, weight: 400 as const, style: "italic" as const },
  ];
}

type Picture = { src: string; width: number; height: number };

/** A picture ready to draw, or null when it can't be had: the drawing copes without. */
async function picture(url: string | null, height: number): Promise<Picture | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    // The drawing library can't read every format; JPEG it can.
    const { data, info } = await sharp(Buffer.from(await res.arrayBuffer()))
      .resize({ height, withoutEnlargement: true })
      .flatten({ background: palette.paper })
      .jpeg({ quality: 88 })
      .toBuffer({ resolveWithObject: true });
    return { src: `data:image/jpeg;base64,${data.toString("base64")}`, width: info.width, height: info.height };
  } catch (e) {
    console.error("[promo] couldn't fetch a picture", e);
    return null;
  }
}

/** The wordmark, as in components/wordmark.tsx. */
function Mark({ size, ink = palette.ink, gilt = palette.gilt }: { size: number; ink?: string; gilt?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-end", fontSize: size, lineHeight: 1, color: ink }}>
      <span>B</span>
      <svg width={size * 1.09} height={size * 0.52} viewBox="32 27 50 24" fill="none" stroke={ink} strokeWidth="3" style={{ margin: `0 ${size * 0.03}px ${size * 0.17}px` }}>
        <circle cx="44" cy="39" r="10.5" />
        <circle cx="70" cy="39" r="10.5" />
        <path d="M54.5 37q2.5-3.5 5 0" strokeWidth="2.5" />
      </svg>
      <span>ksyde</span>
      <span style={{ color: gilt }}>.</span>
    </div>
  );
}

function Cover({ book, author, art, height }: { book: AuthorBook; author: string; art: Picture | null; height: number }) {
  const shadow = "0 24px 60px -12px rgba(31,27,22,0.5)";
  if (art) {
    // eslint-disable-next-line @next/next/no-img-element -- drawn into a picture, not a page
    return <img src={art.src} alt="" width={Math.round((height * art.width) / art.height)} height={height} style={{ borderRadius: 6, boxShadow: shadow }} />;
  }
  const width = Math.round((height * 2) / 3);
  return (
    <div
      style={{
        width,
        height,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: height * 0.05,
        padding: width * 0.12,
        borderRadius: 6,
        boxShadow: shadow,
        textAlign: "center",
        color: palette.paper,
        background: book.cover_color ? mixHex(book.cover_color, palette.ink, 0.35) : palette.green,
      }}
    >
      <div style={{ display: "block", fontSize: width * (book.title.length > 40 ? 0.095 : 0.14), lineHeight: 1.1, lineClamp: 5 }}>{book.title}</div>
      <div style={{ display: "block", fontSize: width * 0.065, opacity: 0.85, lineClamp: 2 }}>{author}</div>
    </div>
  );
}

/** Long titles get smaller type, so they fit without being cut. */
const fit = (text: string, size: number) => Math.round(size * (text.length > 70 ? 0.55 : text.length > 40 ? 0.68 : text.length > 22 ? 0.84 : 1));

/** A picture to post: one of their books, or the author themself. */
export async function promoGraphic(author: AuthorPage, book: AuthorBook | null, shape: Shape, headers: Record<string, string>) {
  const { width, height } = SHAPES[shape];
  const wide = shape === "wide";
  const tall = shape === "story";
  const coverHeight = wide ? 470 : tall ? 900 : 560;
  // Only their own photo: the catalogue's come with credits a graphic has no room for.
  const photo = book ? null : await picture(author.own?.photo_url ?? null, 700);
  const beside = book ? [book] : photo ? [] : [...(author.featured ? [author.featured] : []), ...author.books.filter((b) => b.id !== author.featured?.id)].slice(0, wide ? 2 : 3);
  const small = Math.round(coverHeight * (beside.length > 1 ? 0.62 : 1));
  const [type, ...art] = await Promise.all([fonts(), ...beside.map((b) => picture(b.cover_url, small))]);
  const portrait = wide ? 380 : tall ? 640 : 470;
  const address = `${siteUrl.replace(/^https?:\/\/(www\.)?/, "")}${authorPath(author)}`;
  const heading = book ? book.title : author.name;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: wide ? "row" : "column",
          alignItems: "center",
          justifyContent: "center",
          gap: wide ? 64 : tall ? 80 : 44,
          padding: wide ? "56px 72px" : tall ? "160px 80px" : "56px 72px",
          background: palette.vellum,
          color: palette.ink,
          fontFamily: "Instrument Serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-end", gap: 28, flexShrink: 0 }}>
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- drawn into a picture, not a page
            <img src={photo.src} alt="" width={portrait} height={portrait} style={{ borderRadius: portrait, objectFit: "cover", border: `6px solid ${palette.gilt}` }} />
          ) : (
            beside.map((b, i) => <Cover key={b.id} book={b} author={author.name} art={art[i]} height={small} />)
          )}
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: wide ? "flex-start" : "center",
            textAlign: wide ? "left" : "center",
            // Beside the cover it takes what's left; below, the full width.
            ...(wide ? { flex: 1, minWidth: 0 } : { width: "100%" }),
          }}
        >
          <div style={{ display: "flex", fontSize: tall ? 46 : 34, color: palette.oxblood, fontStyle: "italic" }}>
            {book ? (book.coming ?? "On your shelf yet?") : "Follow me for what’s next"}
          </div>
          <div style={{ display: "block", marginTop: 10, fontSize: fit(heading, tall ? 118 : wide ? 82 : 88), lineHeight: 1, lineClamp: 4, maxWidth: "100%" }}>{heading}</div>
          {book ? <div style={{ display: "flex", marginTop: 16, fontSize: tall ? 52 : 38 }}>{author.name}</div> : null}
          <div style={{ display: "flex", width: 90, height: 3, background: palette.gilt, marginTop: tall ? 44 : 28, marginBottom: tall ? 44 : 28 }} />
          <Mark size={tall ? 84 : 58} />
          <div style={{ display: "flex", marginTop: 14, fontSize: Math.min(tall ? 36 : 28, Math.floor((wide ? 1300 : 2100) / address.length)), color: "#6F655A" }}>{address}</div>
        </div>
      </div>
    ),
    { width, height, fonts: type, headers },
  );
}

export const BADGES = {
  light: { background: palette.cream, ink: palette.ink, gilt: palette.gilt, border: "#DCD1BE" },
  dark: { background: palette.green, ink: palette.paper, gilt: "#E6C084", border: palette.green },
} as const;
export type BadgeStyle = keyof typeof BADGES;
/** As shown; drawn at twice this so it's crisp. */
export const BADGE_SIZE = { width: 232, height: 52 };

/** "Follow me on Booksyde", for an author's website or newsletter. A PNG, since email programs won't show SVG. */
export async function badge(style: BadgeStyle, headers: Record<string, string>) {
  const c = BADGES[style];
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 14,
          borderRadius: 52,
          border: `2px solid ${c.border}`,
          background: c.background,
          color: c.ink,
          fontFamily: "Instrument Serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 40, lineHeight: 1 }}>Follow me on</div>
        <Mark size={50} ink={c.ink} gilt={c.gilt} />
      </div>
    ),
    { width: BADGE_SIZE.width * 2, height: BADGE_SIZE.height * 2, fonts: await fonts(), headers },
  );
}
