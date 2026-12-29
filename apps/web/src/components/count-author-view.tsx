"use client";

import { countAuthorView } from "@booksyde/shared";
import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";

/** Adds this visit to the author page's daily total. In the browser, since the page itself is cached. */
export function CountAuthorView({ authorId }: { authorId: string }) {
  const counted = useRef<string | null>(null);
  useEffect(() => {
    if (counted.current === authorId) return;
    counted.current = authorId;
    void countAuthorView(createClient(), authorId);
  }, [authorId]);
  return null;
}
