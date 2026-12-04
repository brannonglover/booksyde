"use client";

import { acceptFollowRequest, removeFollower } from "@booksyde/shared";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";

/** Accept or decline a follow request, or (mode "remove") stop someone following you. */
export function FollowRequestActions({ followerId, mode = "request" }: { followerId: string; mode?: "request" | "remove" }) {
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  const router = useRouter();

  const run = (action: "accept" | "remove") =>
    startTransition(async () => {
      const client = createClient();
      setFailed(false);
      try {
        if (action === "accept") await acceptFollowRequest(client, followerId);
        else await removeFollower(client, followerId);
        router.refresh();
      } catch {
        setFailed(true);
      }
    });

  const base = "rounded-full px-4 py-1.5 text-sm font-semibold transition disabled:opacity-60";
  return (
    <div className="flex items-center gap-2">
      {failed ? <span className="text-xs text-oxblood">Try again?</span> : null}
      {mode === "request" ? (
        <>
          <button type="button" disabled={pending} onClick={() => run("accept")} className={`${base} bg-primary text-primary-text hover:opacity-90`}>
            Accept
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => run("remove")}
            className={`${base} border border-border bg-surface text-text hover:border-accent hover:text-accent`}
          >
            Decline
          </button>
        </>
      ) : (
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (window.confirm("Remove this follower? They won’t be told, and they can follow you again.")) run("remove");
          }}
          className={`${base} text-muted hover:text-accent`}
        >
          Remove
        </button>
      )}
    </div>
  );
}
