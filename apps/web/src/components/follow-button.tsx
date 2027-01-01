"use client";

import { follow, type FollowState, unfollow } from "@booksyde/shared";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { captureEvent } from "@/components/analytics";
import { AnalyticsEvent } from "@/lib/analytics";
import { createClient } from "@/lib/supabase/client";

const labels: Record<Exclude<FollowState, "self" | "signed-out">, { idle: string; hover?: string }> = {
  none: { idle: "Follow" },
  pending: { idle: "Requested", hover: "Cancel request" },
  following: { idle: "Following", hover: "Unfollow" },
};

/** Follow / Requested / Following, with the follower counts refreshed from the server after each change. */
export function FollowButton({
  userId,
  initial,
  isPrivate,
  compactFor,
}: {
  userId: string;
  initial: FollowState;
  isPrivate: boolean;
  /** The reader's name: draws the small button for a list of readers, and says whom it follows. */
  compactFor?: string;
}) {
  const [state, setState] = useState(initial);
  const [hovered, setHovered] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const pathname = usePathname();

  if (state === "self") return null;
  if (state === "signed-out") {
    return (
      <Link
        href={`/sign-in?next=${encodeURIComponent(pathname)}`}
        className="rounded-full bg-primary px-6 py-2.5 font-semibold text-primary-text hover:opacity-90"
      >
        {isPrivate ? "Sign in to request a look" : "Sign in to follow"}
      </Link>
    );
  }

  const toggle = () =>
    startTransition(async () => {
      const client = createClient();
      try {
        if (state === "none") {
          await follow(client, userId);
          captureEvent(AnalyticsEvent.ReaderFollowed, { requested: isPrivate, location: compactFor ? "home" : "profile" });
          setState(isPrivate ? "pending" : "following");
        } else {
          await unfollow(client, userId);
          setState("none");
        }
        router.refresh();
      } catch {
        // Leave the button as it was; the next tap will try again.
      }
    });

  const label = labels[state];
  const active = state !== "none";
  const text = hovered && label.hover ? label.hover : state === "none" && isPrivate ? "Request to follow" : label.idle;
  return (
    <button
      type="button"
      aria-label={compactFor ? `${text} ${compactFor}` : undefined}
      onClick={toggle}
      disabled={pending}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`rounded-full font-semibold ${compactFor ? "shrink-0 px-4 py-1.5 text-sm" : "min-w-36 px-6 py-2.5"} transition disabled:opacity-60 ${
        active ? "border border-border bg-surface text-text hover:border-accent hover:text-accent" : "bg-primary text-primary-text hover:opacity-90"
      }`}
    >
      {text}
    </button>
  );
}
