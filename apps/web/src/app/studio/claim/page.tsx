import { getAuthor } from "@booksyde/shared";
import type { Metadata } from "next";
import { Suspense } from "react";
import { requireReader } from "@/lib/author-access";
import { StudioSkeleton } from "../studio-frame";
import { ClaimFlow } from "./claim-flow";

export const metadata: Metadata = { title: "Claim your author page" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function ClaimPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<StudioSkeleton />}>
        <Claim searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Claim({ searchParams }: { searchParams: SearchParams }) {
  const { author: wanted, founding } = await searchParams;
  const id = typeof wanted === "string" && UUID.test(wanted) ? wanted : null;
  // Kept through signing in.
  const query = new URLSearchParams({ ...(id ? { author: id } : {}), ...(founding ? { founding: "1" } : {}) }).toString();
  const { supabase } = await requireReader(`/studio/claim${query ? `?${query}` : ""}`);
  const author = id ? await getAuthor(supabase, id) : null;
  return (
    <>
      <header className="mb-10">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">Booksyde for Authors</p>
        <h1 className="mt-3 font-display text-5xl leading-none sm:text-6xl">
          Claim your <em className="text-accent">author page</em>
        </h1>
        <p className="mt-4 text-lg text-muted">
          Find yourself in the catalogue, show us it’s you, and we’ll check it by hand. You keep your reader account just as
          it is, and other readers never see which account is behind the page.
        </p>
      </header>
      <ClaimFlow
        founding={Boolean(founding)}
        initial={
          author
            ? { id: author.id, name: author.name, works: author.books.length, photo_url: author.photo_url, is_verified: author.is_verified }
            : null
        }
      />
    </>
  );
}
