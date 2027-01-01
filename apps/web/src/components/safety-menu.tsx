"use client";

import {
  blockReader,
  getMySafetyFilter,
  CONTENT_REPORT_REASONS,
  type ContentReportReason,
  type ReportTarget,
  reportContent,
  type SafetyFilter,
} from "@booksyde/shared";
import { useRouter } from "next/navigation";
import { createContext, type ReactNode, useContext, useEffect, useRef, useState, useTransition } from "react";
import { reportFiled } from "@/app/report-actions";
import { createClient } from "@/lib/supabase/client";

/*
 * Report and block (App Store guideline 1.2), for club posts, reviews and
 * profiles. The database hides what you've reported and whoever you've
 * blocked from every per-visitor page, so those just refresh. A book's
 * reviews are cached for everyone, so a SafetyProvider round them fetches
 * your blocks and reports in the browser and <Hideable> drops the matches.
 */

type Safety = {
  viewerId: string | null;
  filter: SafetyFilter;
  hideItem: (id: string) => void;
  hideReader: (id: string) => void;
};

const empty: SafetyFilter = { blocked: new Set(), reported: new Set() };
const SafetyContext = createContext<Safety | null>(null);

/**
 * `viewerId` given: the page already knows who's looking and the server has
 * filtered for them. Left out: look the viewer and their filter up here.
 */
export function SafetyProvider({ viewerId, children }: { viewerId?: string | null; children: ReactNode }) {
  const known = viewerId !== undefined;
  const [viewer, setViewer] = useState<string | null>(viewerId ?? null);
  const [filter, setFilter] = useState<SafetyFilter>(empty);

  useEffect(() => {
    if (known) return;
    let live = true;
    const client = createClient();
    (async () => {
      const { data } = await client.auth.getUser();
      if (!live || !data.user) return;
      setViewer(data.user.id);
      const loaded = await getMySafetyFilter(client).catch(() => empty);
      if (live) setFilter(loaded);
    })();
    return () => {
      live = false;
    };
  }, [known]);

  const value: Safety = {
    viewerId: known ? (viewerId ?? null) : viewer,
    filter,
    hideItem: (id) => setFilter((f) => ({ ...f, reported: new Set(f.reported).add(id) })),
    hideReader: (id) => setFilter((f) => ({ ...f, blocked: new Set(f.blocked).add(id) })),
  };
  return <SafetyContext.Provider value={value}>{children}</SafetyContext.Provider>;
}

/** Renders nothing for something you've reported, or by someone you've blocked. */
export function Hideable({ itemId, userId, children }: { itemId: string; userId: string; children: ReactNode }) {
  const safety = useContext(SafetyContext);
  if (safety && (safety.filter.reported.has(itemId) || safety.filter.blocked.has(userId))) return null;
  return children;
}

const nouns: Record<ReportTarget, string> = { club_post: "post", review: "review", profile: "profile" };

/**
 * A "···" button with Report and Block, for something another reader wrote.
 * Hidden when signed out and on your own things.
 */
export function SafetyMenu({
  target,
  author,
  className = "",
}: {
  target: { type: ReportTarget; id: string };
  author: { id: string; username: string };
  className?: string;
}) {
  const safety = useContext(SafetyContext);
  const [open, setOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!menu.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  if (!safety?.viewerId || safety.viewerId === author.id) return null;

  const block = () => {
    setOpen(false);
    if (!window.confirm(blockQuestion(author.username))) return;
    startTransition(async () => {
      try {
        await blockReader(createClient(), author.id);
        safety.hideReader(author.id);
        router.refresh();
      } catch {
        window.alert("We couldn’t block that reader. Please try again.");
      }
    });
  };

  return (
    <div ref={menu} className={`relative inline-block ${className}`}>
      <button
        type="button"
        aria-label={`Report or block @${author.username}`}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={pending}
        onClick={() => setOpen((o) => !o)}
        className="rounded-full px-2 text-base leading-none text-muted hover:text-accent disabled:opacity-60"
      >
        ···
      </button>
      {open ? (
        <div role="menu" className="absolute right-0 top-full z-30 mt-1 w-56 rounded-xl border border-border bg-surface-raised p-1.5 text-left text-sm shadow-xl">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setReporting(true);
            }}
            className="block w-full rounded-lg px-3 py-2 text-left font-medium hover:bg-surface"
          >
            Report this {nouns[target.type]}
          </button>
          <button type="button" role="menuitem" onClick={block} className="block w-full rounded-lg px-3 py-2 text-left font-medium text-accent hover:bg-surface">
            Block @{author.username}
          </button>
        </div>
      ) : null}
      {reporting ? (
        <ReportDialog
          target={target}
          author={author}
          onClose={(outcome) => {
            setReporting(false);
            if (outcome === "blocked") safety.hideReader(author.id);
            if (outcome === "reported" || outcome === "blocked") {
              if (target.type !== "profile") safety.hideItem(target.id);
              router.refresh();
            }
          }}
        />
      ) : null}
    </div>
  );
}

export function blockQuestion(username: string) {
  return `Block @${username}?\n\nYou won’t see their posts, reviews or shelves, and neither of you will be able to follow the other. They won’t be told. You can unblock them in Settings → Blocked readers.`;
}

/** Why are you reporting this? Then thanks, with the offer to block them too. */
export function ReportDialog({
  target,
  author,
  onClose,
}: {
  target: { type: ReportTarget; id: string };
  author: { id: string; username: string };
  onClose: (outcome: "cancelled" | "reported" | "blocked") => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState<ContentReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();
  const noun = nouns[target.type];

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason) {
      setError("Choose a reason.");
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        const { id } = await reportContent(createClient(), { targetType: target.type, targetId: target.id, reason, details });
        if (id) await reportFiled(id);
        setDone(true);
      } catch {
        setError("We couldn’t send that report. Please try again, or email support@booksyde.co.");
      }
    });
  };

  const block = () =>
    startTransition(async () => {
      try {
        await blockReader(createClient(), author.id);
        onClose("blocked");
      } catch {
        setError("We couldn’t block that reader. Please try again.");
      }
    });

  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        onClose(done ? "reported" : "cancelled");
      }}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-border bg-surface-raised p-0 text-text shadow-2xl backdrop:bg-black/40"
    >
      {done ? (
        <div className="flex flex-col gap-4 p-6">
          <h2 className="font-display text-3xl leading-tight">Thanks for telling us</h2>
          <p className="text-muted">
            {target.type === "profile"
              ? `We’ll look at @${author.username}’s profile within a day and take it down if it breaks our rules.`
              : `We’ve hidden this ${noun} for you. We’ll look at it within a day and remove it if it breaks our rules.`}
          </p>
          <p className="text-muted">You can also block @{author.username}, so you don’t see anything else they post.</p>
          {error ? <p className="text-sm text-accent">{error}</p> : null}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => onClose("reported")} className="rounded-full border border-border px-5 py-2 text-sm font-semibold hover:border-accent hover:text-accent">
              Done
            </button>
            <button type="button" onClick={block} disabled={pending} className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-text hover:opacity-90 disabled:opacity-60">
              {pending ? "Blocking…" : `Block @${author.username}`}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4 p-6">
          <h2 className="font-display text-3xl leading-tight">Report this {noun}</h2>
          <p className="text-sm text-muted">What’s wrong with it? Only the Booksyde team sees reports; @{author.username} isn’t told who sent it.</p>
          <fieldset className="flex flex-col gap-1">
            <legend className="sr-only">Reason</legend>
            {CONTENT_REPORT_REASONS.map((r) => (
              <label key={r.value} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-surface">
                <input type="radio" name="reason" value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} className="size-4 accent-[var(--bk-primary)]" />
                {r.label}
              </label>
            ))}
          </fieldset>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-semibold">Anything else we should know? (optional)</span>
            <textarea
              rows={3}
              maxLength={1000}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              className="w-full resize-y rounded-xl border border-border bg-surface px-3 py-2 text-base outline-none focus:border-text/40"
            />
          </label>
          {error ? <p className="text-sm text-accent">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => onClose("cancelled")} className="rounded-full border border-border px-5 py-2 text-sm font-semibold hover:border-accent hover:text-accent">
              Cancel
            </button>
            <button type="submit" disabled={pending} className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-text hover:opacity-90 disabled:opacity-60">
              {pending ? "Sending…" : "Send report"}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
