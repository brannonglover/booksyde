import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { YearInBooksSection } from "@/components/year-in-books";
import { sampleYear } from "./sample";

/*
 * Development only: a reader's year in books and its shareable picture, with
 * made-up numbers, so it can be judged without signing in. /dev/year?books=24
 */

export const metadata: Metadata = { title: "Year in books", robots: { index: false } };

type SearchParams = Promise<{ books?: string }>;

export default function YearPage({ searchParams }: { searchParams: SearchParams }) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-16 sm:px-6">
        <Suspense fallback={<p className="text-muted">Loading…</p>}>
          <Preview searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

async function Preview({ searchParams }: { searchParams: SearchParams }) {
  const books = Number((await searchParams).books) || 24;
  return <YearInBooksSection numeral="II" year={await sampleYear(books)} picture={`/dev/year/card?books=${books}`} />;
}
