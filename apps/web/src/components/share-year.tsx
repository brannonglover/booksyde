"use client";

import { useEffect, useRef, useState } from "react";
import { captureEvent } from "@/components/analytics";
import { AnalyticsEvent } from "@/lib/analytics";

type Props = { year: number; books: number; caption: string; picture: string };

/**
 * "Share my 2026 in books": shows the picture, then shares it with its
 * caption (where the browser can hand files to other apps) or saves it.
 */
export function ShareYear({ year, books, caption, picture }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [file, setFile] = useState<{ file: File; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  const url = file?.url;
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  const track = (method: "share" | "save" | "copy_caption") =>
    captureEvent(AnalyticsEvent.YearInBooksShared, { method, year, books });

  // Fetched before the share button can be pressed: browsers only open the share sheet straight after a click.
  const open = async () => {
    dialog.current?.showModal();
    setFailed(false);
    setCopied(false);
    try {
      const res = await fetch(picture);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      setFile({ file: new File([blob], `my-${year}-in-books.png`, { type: "image/png" }), url: URL.createObjectURL(blob) });
    } catch {
      setFailed(true);
    }
  };

  const share = async () => {
    if (!file) return;
    try {
      // The caption goes along where the browser can send both.
      const both = { files: [file.file], text: caption };
      await navigator.share(navigator.canShare(both) ? both : { files: [file.file] });
      track("share");
    } catch (e) {
      // Closing the share sheet is not a failure.
      if (!(e instanceof DOMException && e.name === "AbortError")) setFailed(true);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      setCopied(true);
      track("copy_caption");
    } catch {
      setFailed(true);
    }
  };

  const canShare = file !== null && typeof navigator.canShare === "function" && navigator.canShare({ files: [file.file] });
  const primary = "rounded-full bg-primary px-6 py-2.5 font-semibold text-primary-text hover:opacity-90";
  const outline = "rounded-full border border-border bg-surface px-5 py-2.5 font-semibold text-text hover:border-accent hover:text-accent";

  return (
    <>
      <button type="button" onClick={open} className={`${primary} shrink-0`}>
        Share my {year} in books
      </button>
      <dialog
        ref={dialog}
        aria-label={`My ${year} in books`}
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-border bg-surface-raised p-5 text-text shadow-2xl backdrop:bg-ink/60"
      >
        <div className="flex flex-col gap-4">
          <div className="mx-auto flex aspect-[4/5] w-full max-w-[min(100%,48vh)] items-center justify-center overflow-hidden rounded-xl bg-surface">
            {file ? (
              // eslint-disable-next-line @next/next/no-img-element -- a picture made in the browser's memory
              <img src={file.url} alt={caption} className="h-full w-full" />
            ) : (
              <p className="px-6 text-center font-display text-xl italic text-muted" role="status">
                {failed ? "We couldn’t make your picture." : "Making your picture…"}
              </p>
            )}
          </div>
          <p className="whitespace-pre-line text-sm text-muted">{caption}</p>
          {failed ? <p className="text-sm text-accent">That didn&rsquo;t work. Try again in a moment.</p> : null}
          <div className="flex flex-wrap gap-2">
            {canShare ? (
              <button type="button" onClick={share} className={primary}>
                Share
              </button>
            ) : null}
            {file ? (
              <a href={file.url} download={file.file.name} onClick={() => track("save")} className={canShare ? outline : primary}>
                Save picture
              </a>
            ) : null}
            <button type="button" onClick={copy} className={outline}>
              {copied ? "Copied ✓" : "Copy caption"}
            </button>
            <button type="button" onClick={() => dialog.current?.close()} className="ml-auto px-3 py-2.5 font-semibold text-muted hover:text-accent">
              Close
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
