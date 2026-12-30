import type { Metadata } from "next";
import { Suspense } from "react";
import { AnalyticsEvent, track } from "@/lib/analytics";
import { BADGE_SIZE, BADGES, promoUrl, qrSvg, SHAPES } from "@/lib/promo";
import { siteUrl } from "@/lib/site";
import { StudioFrame, StudioSkeleton } from "../../studio-frame";
import { BookPicker } from "./book-picker";
import { CopyButton, ShareSheetButton } from "./copy-button";
import { shareTarget } from "./target";

/*
 * Things to share: a link, a QR code, pictures and a badge, for the author's
 * page or one of their books. Every link carries ?from=, so visits and new
 * readers show up on their Insights page.
 */

export const metadata: Metadata = { title: "Share" };

type Props = { params: Promise<{ author: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function SharePage(props: Props) {
  return (
    <Suspense fallback={<StudioSkeleton />}>
      <Share {...props} />
    </Suspense>
  );
}

const button = "rounded-full border border-border px-5 py-2.5 text-sm font-semibold hover:border-accent hover:text-accent";

async function Share({ params, searchParams }: Props) {
  const [{ author: id }, { book: wanted }] = await Promise.all([params, searchParams]);
  const { author, authors, book } = await shareTarget(id, wanted);
  const url = promoUrl(author, book);
  const shared = { author_id: author.id, ...(book ? { work_id: book.id } : {}) };
  const downloaded = (method: string) => track(AnalyticsEvent.AuthorProfileShared, { ...shared, method, location: "studio" });
  const base = `/studio/${author.id}/share`;
  const which = book ? `&book=${book.id}` : "";
  const what = book ? book.title : author.name;

  return (
    <StudioFrame author={author} authors={authors} section="/share">
      <div className="flex flex-col gap-14">
        <div className="flex flex-col gap-6">
          <p className="max-w-2xl text-muted">
            Bring your readers with you. These all lead to your page or your book, and when someone new joins Booksyde
            through one, it counts on your Insights page.
          </p>
          <BookPicker authorId={author.id} current={book?.id ?? ""} books={author.books} />
        </div>

        <section className="flex flex-col gap-4">
          <h2 className="font-display text-3xl">Link</h2>
          <p className="select-all rounded-2xl border border-border bg-surface px-5 py-4 [overflow-wrap:anywhere]">{url}</p>
          <div className="flex flex-wrap items-center gap-3">
            <ShareSheetButton url={url} title={`${what} on Booksyde`} shared={shared} />
            <CopyButton key={url} text={url} label="Copy link" method="copy" shared={shared} />
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="font-display text-3xl">QR code</h2>
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <div
              role="img"
              aria-label={`QR code for ${what}`}
              className="w-44 shrink-0 overflow-hidden rounded-2xl border border-border bg-white [&>svg]:block [&>svg]:size-full"
              dangerouslySetInnerHTML={{ __html: qrSvg(url) }}
            />
            <div className="flex flex-col gap-4">
              <p className="max-w-md text-muted">
                For bookmarks, signing tables and the back of your book. Print it at least 2&nbsp;cm (¾ inch) wide, and try
                it with your phone before you print a thousand.
              </p>
              <div className="flex flex-wrap gap-3">
                <a href={`${base}/qr?as=png${which}`} download className={button} {...downloaded("qr")}>
                  Download PNG
                </a>
                <a href={`${base}/qr?as=svg${which}`} download className={button} {...downloaded("qr")}>
                  Download SVG, for print
                </a>
              </div>
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="font-display text-3xl">Graphics</h2>
          <p className="max-w-2xl text-muted">Ready to post. Add your link in the caption or as a sticker, since pictures can’t be tapped.</p>
          <ul className="grid items-end gap-8 sm:grid-cols-3">
            {Object.entries(SHAPES).map(([shape, s]) => (
              <li key={shape} className="flex flex-col gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- drawn for this author alone, at the size it's saved */}
                <img
                  key={which}
                  src={`${base}/graphic?shape=${shape}${which}`}
                  alt={`${s.label} graphic for ${what}`}
                  width={s.width}
                  height={s.height}
                  loading="lazy"
                  className="h-auto w-full max-w-72 rounded-xl border border-border bg-border/40"
                />
                <p>
                  <span className="block font-semibold">{s.label}</span>
                  <span className="block text-sm text-muted">{s.use}</span>
                </p>
                <a href={`${base}/graphic?shape=${shape}${which}&download=1`} download className={`self-start ${button}`} {...downloaded("graphic")}>
                  Download<span className="sr-only"> the {s.label.toLowerCase()} graphic</span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        {book ? null : (
          <section className="flex flex-col gap-4">
            <h2 className="font-display text-3xl">Badge for your website</h2>
            <p className="max-w-2xl text-muted">
              Paste the code into your website or newsletter wherever it takes HTML. If yours only takes pictures and
              links, save the picture and link it to the address above.
            </p>
            <ul className="grid gap-6 md:grid-cols-2">
              {Object.keys(BADGES).map((style) => {
                const code = `<a href="${url}"><img src="${siteUrl}/badge/${style}.png" alt="Follow ${escapeHtml(author.name)} on Booksyde" width="${BADGE_SIZE.width}" height="${BADGE_SIZE.height}"></a>`;
                return (
                  <li key={style} className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-5">
                    {/* eslint-disable-next-line @next/next/no-img-element -- exactly what their website will show */}
                    <img src={`/badge/${style}.png`} alt={`The ${style} badge: Follow me on Booksyde`} width={BADGE_SIZE.width} height={BADGE_SIZE.height} />
                    <code className="block select-all rounded-xl bg-background px-4 py-3 text-xs [overflow-wrap:anywhere]">{code}</code>
                    <CopyButton text={code} label={`Copy code${style === "light" ? ", light" : ", dark"}`} method="badge" shared={shared} />
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </StudioFrame>
  );
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
