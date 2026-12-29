"use client";

import { REPORT_REASONS, reportAnnouncement, type ReportReason } from "@booksyde/shared";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const PROBLEMS: Record<string, React.ReactNode> = {
  not_there: "This one can’t be reported: it’s yours, or it’s already gone.",
  too_many_reports: "You’ve sent a lot of reports today. We’ll get to those first.",
};

/** A quiet way to tell us about an author's update. An admin looks at each one; the author isn't told who. */
export function ReportUpdate({ id }: { id: string }) {
  const [state, setState] = useState<"closed" | "open" | "busy" | "sent" | "signed-out">("closed");
  const [error, setError] = useState<React.ReactNode>(null);
  const pathname = usePathname();

  if (state === "sent") {
    return (
      <p role="status" className="text-sm text-muted">
        Thank you. We’ll take a look.
      </p>
    );
  }
  if (state === "signed-out") {
    return (
      <p className="text-sm text-muted">
        <Link href={`/sign-in?next=${encodeURIComponent(pathname)}`} className="text-accent underline underline-offset-4">
          Sign in
        </Link>{" "}
        to report this.
      </p>
    );
  }
  if (state === "closed") {
    return (
      <button type="button" onClick={() => setState("open")} className="self-start text-sm text-muted underline underline-offset-4 hover:text-text">
        Report
      </button>
    );
  }

  return (
    <form
      className="flex max-w-md flex-col gap-3 rounded-xl border border-border bg-surface-raised p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setState("busy");
        setError(null);
        try {
          await reportAnnouncement(createClient(), id, String(form.get("reason")) as ReportReason, String(form.get("note") ?? ""));
          setState("sent");
        } catch (err) {
          const code = err instanceof Error ? err.message : "";
          // Signed-out visitors aren't allowed to call it at all.
          if (code === "signed_out" || /permission denied/i.test(code)) return setState("signed-out");
          setError(PROBLEMS[code] ?? "That didn’t send. Please try again.");
          setState("open");
        }
      }}
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-semibold">What’s wrong with it?</legend>
        {REPORT_REASONS.map((r, i) => (
          <label key={r.value} className="flex items-center gap-2.5">
            <input type="radio" name="reason" value={r.value} defaultChecked={i === 0} className="size-4 accent-[var(--bk-primary)]" />
            {r.label}
          </label>
        ))}
      </fieldset>
      <label className="text-sm">
        Anything else? (optional)
        <textarea name="note" rows={2} maxLength={1000} className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-base" />
      </label>
      {error ? (
        <p role="alert" className="text-sm text-accent">
          {error}
        </p>
      ) : null}
      <div className="flex gap-3">
        <button disabled={state === "busy"} className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-text disabled:opacity-60">
          {state === "busy" ? "Sending…" : "Send report"}
        </button>
        <button type="button" onClick={() => setState("closed")} className="px-3 text-sm font-semibold text-muted">
          Never mind
        </button>
      </div>
    </form>
  );
}
