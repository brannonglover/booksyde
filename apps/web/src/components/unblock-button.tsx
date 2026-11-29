"use client";

import { unblockReader } from "@booksyde/shared";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { createClient } from "@/lib/supabase/client";

/** Lift a block; the page refreshes to show the reader's things again. */
export function UnblockButton({ userId, username, className = "" }: { userId: string; username: string; className?: string }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          try {
            await unblockReader(createClient(), userId);
            router.refresh();
          } catch {
            window.alert("We couldn’t unblock that reader. Please try again.");
          }
        })
      }
      aria-label={`Unblock @${username}`}
      className={`rounded-full border border-current/30 px-5 py-2 text-sm font-semibold transition hover:border-accent hover:text-accent disabled:opacity-60 ${className}`}
    >
      {pending ? "Unblocking…" : "Unblock"}
    </button>
  );
}
