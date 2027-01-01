import "server-only";

import type { YearCover, YearInBooks } from "@booksyde/shared";
import { mixHex, palette } from "@booksyde/theme";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { trustedCoverUrl } from "./cover-hosts";

/*
 * A reader's year in books as a picture to post: 4:5, the tallest shape
 * Instagram and Facebook feeds show whole, and fine in a story too. The website
 * and the app both use it. It names no one, so nothing private goes out with it
 * beyond the books themselves.
 */

const WIDTH = 1080;
const HEIGHT = 1350;
const GOLD = "#E0B872";
const numberFormat = new Intl.NumberFormat("en");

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

type Art = { src: string; ratio: number };

/** The cover as a JPEG the drawing library can read, or null when it can't be had: a typeset one stands in. */
async function coverArt(raw: string | null, height: number): Promise<Art | null> {
  const url = trustedCoverUrl(raw);
  if (!url) return null;
  // Otherwise Open Library sends a blank 1px image for a missing cover.
  if (url.hostname === "covers.openlibrary.org") url.searchParams.set("default", "false");
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const { data, info } = await sharp(Buffer.from(await res.arrayBuffer()))
      .resize({ height: height * 2, withoutEnlargement: true })
      .flatten({ background: palette.paper })
      .jpeg({ quality: 86 })
      .toBuffer({ resolveWithObject: true });
    // Each keeps its own shape, so no title is cropped, within what fits three to a row.
    const ratio = Math.min(Math.max(info.width / info.height, 0.55), 0.8);
    return { src: `data:image/jpeg;base64,${data.toString("base64")}`, ratio };
  } catch {
    return null;
  }
}

function Cover({ book, art, height }: { book: YearCover; art: Art | null; height: number }) {
  const width = Math.round(height * (art?.ratio ?? 2 / 3));
  const frame = { width, height, borderRadius: 6, boxShadow: "0 12px 32px rgba(10,20,15,0.45)" };
  // eslint-disable-next-line @next/next/no-img-element -- drawn into a picture, not a page
  if (art) return <img src={art.src} alt="" width={width} height={height} style={{ ...frame, objectFit: "cover" }} />;
  return (
    <div
      style={{
        ...frame,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: width * 0.1,
        textAlign: "center",
        color: palette.paper,
        background: mixHex(book.cover_color ?? palette.oxblood, palette.ink, 0.3),
      }}
    >
      <div style={{ display: "block", fontSize: width * (book.title.length > 40 ? 0.1 : 0.14), lineHeight: 1.1, lineClamp: 5 }}>{book.title}</div>
      <div style={{ display: "block", marginTop: height * 0.05, fontSize: width * 0.08, opacity: 0.85, lineClamp: 2 }}>{book.author}</div>
    </div>
  );
}

/** The wordmark, as in components/wordmark.tsx. */
function Mark({ size }: { size: number }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-end", fontSize: size, lineHeight: 1 }}>
      <span>B</span>
      <svg
        width={size * 1.09}
        height={size * 0.52}
        viewBox="32 27 50 24"
        fill="none"
        stroke={GOLD}
        strokeWidth="3"
        style={{ margin: `0 ${size * 0.03}px ${size * 0.17}px` }}
      >
        <circle cx="44" cy="39" r="10.5" />
        <circle cx="70" cy="39" r="10.5" />
        <path d="M54.5 37q2.5-3.5 5 0" strokeWidth="2.5" />
      </svg>
      <span>ksyde</span>
      <span style={{ color: GOLD }}>.</span>
    </div>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ display: "flex", fontSize: 128, lineHeight: 1 }}>{numberFormat.format(value)}</div>
      <div style={{ display: "flex", fontSize: 38, fontStyle: "italic", color: GOLD }}>{label}</div>
    </div>
  );
}

export async function yearCard(year: YearInBooks, headers: Record<string, string>) {
  const books = year.highlights?.covers ?? [];
  // One row of up to three; more than that makes two rows, smaller.
  const perRow = books.length > 4 ? 3 : books.length === 4 ? 2 : 3;
  const rows = books.length > 3 ? [books.slice(0, perRow), books.slice(perRow)] : [books];
  const height = rows.length > 1 ? 292 : books.length === 3 ? 420 : 500;
  const [type, ...art] = await Promise.all([fonts(), ...books.map((b) => coverArt(b.cover_url, height))]);
  const favorite = year.highlights?.favorite;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "56px 64px 52px",
          background: palette.green,
          color: palette.paper,
          fontFamily: "Instrument Serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", fontSize: 104, lineHeight: 1 }}>
          <span>My&nbsp;</span>
          <span style={{ fontStyle: "italic", color: GOLD }}>{year.year}</span>
          <span>&nbsp;in books{year.over ? "" : ", so far"}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 26 }}>
          {rows.map((row, r) => (
            <div key={r} style={{ display: "flex", gap: 30 }}>
              {row.map((b, i) => (
                <Cover key={i} book={b} art={art[r * perRow + i]} height={height} />
              ))}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 110 }}>
          <Stat value={year.books} label={year.books === 1 ? "book" : "books"} />
          {year.pages > 0 ? <Stat value={year.pages} label="pages" /> : null}
        </div>
        {favorite ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%", textAlign: "center" }}>
            <div style={{ display: "flex", fontSize: 34, fontStyle: "italic", color: GOLD }}>My favorite</div>
            <div style={{ display: "block", fontSize: favorite.title.length > 40 ? 40 : 52, lineHeight: 1.1, lineClamp: 2, maxWidth: "100%" }}>{favorite.title}</div>
          </div>
        ) : null}
        <div style={{ display: "flex", width: "100%", alignItems: "flex-end", justifyContent: "space-between" }}>
          <Mark size={54} />
          <div style={{ display: "flex", fontSize: 34, opacity: 0.85 }}>booksyde.co</div>
        </div>
      </div>
    ),
    { width: WIDTH, height: HEIGHT, fonts: type, headers },
  );
}
