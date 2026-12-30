"use client";

import { formatDay } from "@booksyde/shared";
import { useState } from "react";

export type Bar = { starts: string; ends: string; value: number };

/**
 * One count, week by week. Hovering or tapping a week says its number; the
 * numbers are also in the page's table, which is what screen readers get.
 */
export function WeekBars({ title, unit, bars }: { title: string; unit: [one: string, many: string]; bars: Bar[] }) {
  const [at, setAt] = useState<number | null>(null);
  const top = Math.max(...bars.map((b) => b.value));
  const shown = at === null ? null : bars[at];
  return (
    <figure className="flex flex-col rounded-2xl border border-border bg-surface p-5">
      <figcaption className="font-semibold">{title}</figcaption>
      <p aria-hidden className="mt-1 h-5 text-sm text-muted">
        {shown
          ? `${shown.value.toLocaleString("en-US")} ${shown.value === 1 ? unit[0] : unit[1]}, ${day(shown.starts)} – ${day(shown.ends)}`
          : `Busiest week: ${top.toLocaleString("en-US")}`}
      </p>
      <div aria-hidden className="mt-4 flex h-32 border-b border-border" onPointerLeave={() => setAt(null)}>
        {bars.map((b, i) => (
          // The whole column answers, not just the bar.
          <span key={b.starts} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)} className="flex h-full max-w-10 flex-1 items-end px-px">
            <span
              className={`w-full rounded-t bg-primary transition-opacity ${at !== null && at !== i ? "opacity-40" : ""}`}
              // A week with something in it always shows.
              style={{ height: b.value ? `max(3px, ${(b.value / top) * 100}%)` : 0 }}
            />
          </span>
        ))}
      </div>
      <p aria-hidden className="mt-2 flex justify-between text-xs text-muted">
        <span>{day(bars[0].starts)}</span>
        <span>{day(bars[bars.length - 1].ends)}</span>
      </p>
    </figure>
  );
}

/** "Dec 23": the year is plain from a chart that ends today. */
const day = (date: string) => formatDay(date).replace(/, \d{4}$/, "");
