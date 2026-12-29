import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAuthor } from "@/lib/author-access";
import { BookForm } from "../../../book-form";
import { StudioFrame, StudioSkeleton } from "../../../studio-frame";

export const metadata: Metadata = { title: "Add a book" };

type Params = Promise<{ author: string }>;

export default function NewBookPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<StudioSkeleton />}>
      <NewBook params={params} />
    </Suspense>
  );
}

async function NewBook({ params }: { params: Params }) {
  const { author, authors } = await requireAuthor((await params).author, "/books/new");
  return (
    <StudioFrame author={author} authors={authors} section="/books">
      <header className="mb-8 max-w-2xl">
        <h2 className="font-display text-4xl">Add a book</h2>
        <p className="mt-2 text-muted">
          One that’s out already, or one that’s on its way. The title is all we need; the more you fill in, the better its page will look. Give it a
          date and we’ll tell your followers it’s coming.
        </p>
      </header>
      <BookForm authorId={author.id} authorName={author.name} />
    </StudioFrame>
  );
}
