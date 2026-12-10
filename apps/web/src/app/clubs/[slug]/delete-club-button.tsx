"use client";

import { deleteClub } from "@booksyde/shared";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { captureEvent } from "@/components/analytics";
import { AnalyticsEvent } from "@/lib/analytics";
import { createClient } from "@/lib/supabase/client";

/** For the owner only: deletes the club for good, after a confirmation, and goes back to the Clubs page. */
export function DeleteClubButton({ clubId, clubName, members }: { clubId: string; clubName: string; members: number }) {
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const remove = () => {
    const others = members - 1;
    const who = others > 0 ? ` Its ${others} other ${others === 1 ? "member loses" : "members lose"} it too.` : "";
    if (!window.confirm(`Delete “${clubName}” for good? Its discussion and reading list go with it.${who} This can’t be undone.`)) {
      return;
    }
    setError(false);
    startTransition(async () => {
      try {
        await deleteClub(createClient(), clubId);
        captureEvent(AnalyticsEvent.ClubDeleted, { members });
        router.replace("/clubs");
        router.refresh();
      } catch {
        setError(true);
      }
    });
  };

  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        onClick={remove}
        disabled={pending}
        className="self-start text-sm font-semibold text-muted underline-offset-4 hover:text-accent hover:underline disabled:opacity-60"
      >
        {pending ? "Deleting…" : "Delete this club"}
      </button>
      {error ? <p className="text-sm text-accent">We couldn&rsquo;t delete the club. Please try again.</p> : null}
    </div>
  );
}
