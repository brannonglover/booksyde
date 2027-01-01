import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAuthor } from "@/lib/author-access";
import { AnnouncementForm } from "../../../announcement-form";
import { StudioFrame, StudioSkeleton } from "../../../studio-frame";

export const metadata: Metadata = { title: "Write an update" };

type Params = Promise<{ author: string }>;

export default function NewAnnouncementPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<StudioSkeleton />}>
      <NewAnnouncement params={params} />
    </Suspense>
  );
}

async function NewAnnouncement({ params }: { params: Params }) {
  const { author, authors } = await requireAuthor((await params).author, "/announcements/new");
  return (
    <StudioFrame author={author} authors={authors} section="/announcements">
      <div className="flex flex-col gap-8">
        <header>
          <Link href={`/studio/${author.id}/announcements`} className="text-sm font-semibold text-muted hover:text-accent">
            ← Announcements
          </Link>
          <h2 className="mt-3 font-display text-4xl">Write an update</h2>
        </header>
        <AnnouncementForm authorId={author.id} books={author.books.map((b) => ({ id: b.id, title: b.title }))} />
      </div>
    </StudioFrame>
  );
}
