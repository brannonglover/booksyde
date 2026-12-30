"use client";

import { useRouter } from "next/navigation";

/** What to share: the author's page, or one of their books. */
export function BookPicker({ authorId, current, books }: { authorId: string; current: string; books: { id: string; title: string }[] }) {
  const router = useRouter();
  return (
    <label className="flex max-w-md flex-col gap-1.5 text-sm font-semibold">
      What are you sharing?
      <select
        value={current}
        onChange={(e) => router.push(`/studio/${authorId}/share${e.target.value ? `?book=${e.target.value}` : ""}`, { scroll: false })}
        className="rounded-xl border border-border bg-surface-raised px-4 py-3 text-base font-normal"
      >
        <option value="">Your author page</option>
        {books.map((b) => (
          <option key={b.id} value={b.id}>
            {b.title}
          </option>
        ))}
      </select>
    </label>
  );
}
