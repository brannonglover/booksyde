"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { burstArt, GREETING_STORAGE_KEY, greetingYear, newYearGreeting as show, previewGreetingYear } from "@booksyde/theme";
import { Wordmark } from "@/components/wordmark";

/*
 * Happy New Year: a few seconds of fireworks over the page, on a reader's first
 * visit of 1 to 7 January (see greeting.ts in @booksyde/theme). A click or any
 * key ends it early. With reduced motion it's a still picture that fades in and
 * out. Add ?season=newyear to the address to see it at any time.
 */

// Worked out once per page load, when the tab is first looked at.
let year: number | null | undefined;
function readYear() {
  if (year !== undefined) return year;
  // Opened in a background tab: wait, so the show isn't over before they get there.
  if (document.visibilityState === "hidden") return null;
  const forced = new URLSearchParams(window.location.search).get("season");
  if (forced) return (year = forced === "newyear" ? previewGreetingYear() : null);
  year = greetingYear();
  try {
    if (year !== null && localStorage.getItem(GREETING_STORAGE_KEY) === String(year)) year = null;
    // Saved before it plays, so a reader who clicks straight through isn't greeted again.
    if (year !== null) localStorage.setItem(GREETING_STORAGE_KEY, String(year));
  } catch {
    // Storage is blocked, so we couldn't remember: better no greeting than one on every page.
    year = null;
  }
  return year;
}

function subscribe(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

export function NewYearGreeting() {
  const greeting = useSyncExternalStore(subscribe, readYear, () => null);
  const [stage, setStage] = useState<"playing" | "leaving" | "over">("playing");
  const showing = greeting !== null && stage !== "over";

  useEffect(() => {
    if (!showing) return;
    const leave = () => setStage("leaving");
    window.addEventListener("keydown", leave);
    return () => window.removeEventListener("keydown", leave);
  }, [showing]);

  // On a timer, not the animation's end: if the styles ever failed to load, it would never go away.
  useEffect(() => {
    if (!showing) return;
    const timer = setTimeout(() => setStage("over"), stage === "leaving" ? 250 : show.duration);
    return () => clearTimeout(timer);
  }, [showing, stage]);

  if (!showing) return null;
  return (
    <div
      onClick={() => setStage("leaving")}
      className="fixed inset-0 z-[70] grid cursor-pointer place-items-center overflow-hidden text-text"
      style={
        {
          background: show.sky,
          // The logo and words in starlight and gold, whichever theme the page is in.
          "--bk-text": show.text,
          "--bk-highlight": show.gold,
          animation:
            stage === "leaving"
              ? "greeting-out 250ms ease-out both"
              : `greeting-in ${show.fadeIn}ms ease-out both, greeting-out ${show.fadeOut}ms ease-in ${show.duration - show.fadeOut}ms forwards`,
        } as React.CSSProperties
      }
    >
      <div aria-hidden className="absolute inset-0">
        {show.bursts.map((b) => (
          <div key={b.at} className="absolute" style={{ left: `${b.x}%`, top: `${b.y}%`, color: b.color }}>
            <span
              className="absolute -left-[1.5px] h-4 w-[3px] rounded-full bg-current opacity-0 motion-safe:animate-[greeting-rocket_var(--flight)_ease-out_var(--at)]"
              style={{ "--flight": `${show.flight}ms`, "--at": `${b.at - show.flight}ms` } as React.CSSProperties}
            />
            <svg
              viewBox={burstArt.viewBox}
              className="absolute -translate-1/2 opacity-70 motion-safe:animate-[greeting-burst_var(--burn)_ease-out_var(--at)_both]"
              style={
                {
                  width: `${b.size}vmin`,
                  height: `${b.size}vmin`,
                  rotate: `${b.rotate}deg`,
                  "--burn": `${show.burn}ms`,
                  "--at": `${b.at}ms`,
                } as React.CSSProperties
              }
              fill="none"
              stroke="currentColor"
              strokeWidth={burstArt.strokeWidth * show.stroke}
              strokeLinecap="round"
            >
              <path d={burstArt.long + burstArt.short + burstArt.sparks} />
            </svg>
          </div>
        ))}
      </div>
      <div role="status" className="relative px-6 text-center font-display motion-safe:animate-[greeting-words_900ms_cubic-bezier(0.2,0.8,0.2,1)_250ms_both]">
        <p className="text-2xl tracking-[0.3em] text-highlight [text-indent:0.3em]">{greeting}</p>
        <p className="mt-2 text-[min(14vw,6rem)] leading-none whitespace-nowrap">
          Happy <em className="text-highlight">New Year</em>
        </p>
        <p className="mt-6 text-2xl sm:text-3xl">
          from <Wordmark className="ml-1" />
        </p>
      </div>
    </div>
  );
}
