"use client";

import { type BookLink, MAX_BOOK_LINKS } from "@booksyde/shared";
import { useState } from "react";

type Row = BookLink & { key: number };

/** Shop links, one row each: what it's called and where it goes. */
export function LinkRows({ initial, errors = {}, onChange }: { initial: BookLink[]; errors?: Record<string, string | undefined>; onChange?: () => void }) {
  const [rows, setRows] = useState<Row[]>(() => (initial.length ? initial : [{ label: "", url: "" }]).map((l, key) => ({ ...l, key })));
  const [next, setNext] = useState(rows.length);
  const update = (change: (rows: Row[]) => Row[]) => {
    setRows(change);
    onChange?.();
  };
  const input = "w-full min-w-0 rounded-xl border bg-surface-raised px-4 py-3 text-base text-text outline-none placeholder:text-muted/70 focus:border-text/40 focus:ring-4 focus:ring-highlight/20";
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-4">
        {rows.map((r, i) => {
          const error = errors[`${i}.label`] ?? errors[`${i}.url`];
          return (
            <li key={r.key} className="flex flex-col gap-1.5">
              <div className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[14rem_1fr_auto]">
                <input
                  name="link_label"
                  aria-label={`Shop ${i + 1} name`}
                  placeholder="Signed copies"
                  maxLength={40}
                  value={r.label}
                  onChange={(e) => update((all) => all.map((x) => (x.key === r.key ? { ...x, label: e.target.value } : x)))}
                  className={`${input} ${errors[`${i}.label`] ? "border-accent" : "border-border"}`}
                />
                <input
                  name="link_url"
                  aria-label={`Shop ${i + 1} link`}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? `link-${i}-error` : undefined}
                  inputMode="url"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="yourshop.com/book"
                  value={r.url}
                  onChange={(e) => update((all) => all.map((x) => (x.key === r.key ? { ...x, url: e.target.value } : x)))}
                  className={`${input} col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto ${errors[`${i}.url`] ? "border-accent" : "border-border"}`}
                />
                <button
                  type="button"
                  onClick={() => update((all) => all.filter((x) => x.key !== r.key))}
                  className="col-start-2 row-start-1 px-2 text-sm font-semibold text-muted hover:text-accent sm:col-start-auto sm:row-start-auto"
                >
                  Remove<span className="sr-only"> link {i + 1}</span>
                </button>
              </div>
              {error ? (
                <p id={`link-${i}-error`} className="text-sm text-accent">
                  {error}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
      {rows.length < MAX_BOOK_LINKS ? (
        <button
          type="button"
          onClick={() => {
            update((all) => [...all, { label: "", url: "", key: next }]);
            setNext((n) => n + 1);
          }}
          className="self-start text-sm font-semibold text-accent underline underline-offset-4"
        >
          Add a link
        </button>
      ) : null}
    </div>
  );
}
