"use client";

import type { MyAuthor } from "@booksyde/shared";
import { useRouter } from "next/navigation";

/** For readers who write under more than one name. */
export function AuthorSwitcher({ authors, current, section }: { authors: MyAuthor[]; current: string; section: string }) {
  const router = useRouter();
  return (
    <label className="flex flex-col gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-muted">
      Writing as
      <select
        value={current}
        onChange={(e) => router.push(`/studio/${e.target.value}${section}`)}
        className="rounded-xl border border-border bg-surface-raised px-4 py-2.5 text-base font-normal normal-case tracking-normal text-text"
      >
        {authors.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
    </label>
  );
}
