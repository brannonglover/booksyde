import { authorPath, formatDay, getAnnouncement } from "@booksyde/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAuthor } from "@/lib/author-access";
import { AnnouncementForm, DeleteAnnouncement } from "../../../announcement-form";
import { StudioFrame, StudioSkeleton } from "../../../studio-frame";

export const metadata: Metadata = { title: "Your update" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Params = Promise<{ author: string; id: string }>;

export default function AnnouncementPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<StudioSkeleton />}>
      <Announcement params={params} />
    </Suspense>
  );
}

async function Announcement({ params }: { params: Params }) {
  const { author: authorId, id } = await params;
  const { supabase, author, authors } = await requireAuthor(authorId, `/announcements/${id}`);
  const a = UUID.test(id) ? await getAnnouncement(supabase, author.id, id) : null;
  if (!a) notFound();
  return (
    <StudioFrame author={author} authors={authors} section="/announcements">
      <div className="flex flex-col gap-8">
        <header>
          <Link href={`/studio/${author.id}/announcements`} className="text-sm font-semibold text-muted hover:text-accent">
            ← Announcements
          </Link>
          <h2 className="mt-3 text-balance font-display text-4xl">{a.published_at ? "Change your update" : "Finish your draft"}</h2>
          {a.published_at && !a.hidden_at ? (
            <p className="mt-1 text-muted">
              Published {formatDay(a.published_at)} ·{" "}
              <Link href={`${authorPath(author)}/updates?post=${a.id}`} className="text-accent underline underline-offset-4">
                See it on your page
              </Link>
            </p>
          ) : null}
        </header>
        {a.hidden_at ? (
          <div role="note" className="max-w-2xl rounded-2xl border border-accent/40 bg-accent/10 px-5 py-4">
            <p className="font-semibold">We’ve taken this down, so readers can’t see it.</p>
            <p className="mt-1 whitespace-pre-line">{a.hidden_reason}</p>
            <p className="mt-2 text-sm text-muted">If you’ve put it right, or think we’re mistaken, reply to the email we sent you.</p>
          </div>
        ) : null}
        <AnnouncementForm
          authorId={author.id}
          books={author.books.map((b) => ({ id: b.id, title: b.title }))}
          announcement={{
            id: a.id,
            kind: a.kind,
            title: a.title ?? "",
            body: a.body,
            work_id: a.book?.id ?? "",
            link_url: a.link_url ?? "",
            image_path: a.image_path,
            image_url: a.image_url,
            published: Boolean(a.published_at),
          }}
        />
        <DeleteAnnouncement authorId={author.id} id={a.id} />
      </div>
    </StudioFrame>
  );
}
