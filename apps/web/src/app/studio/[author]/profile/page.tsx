import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAuthor } from "@/lib/author-access";
import { StudioFrame, StudioSkeleton } from "../../studio-frame";
import { AuthorProfileForm } from "./author-profile-form";

export const metadata: Metadata = { title: "Your author page" };

type Params = Promise<{ author: string }>;

export default function AuthorProfilePage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<StudioSkeleton />}>
      <EditProfile params={params} />
    </Suspense>
  );
}

async function EditProfile({ params }: { params: Params }) {
  const { supabase, author, authors } = await requireAuthor((await params).author, "/profile");
  // What the page falls back to for anything they leave blank.
  const { data: catalogue } = await supabase
    .from("authors")
    .select("bio, photo_url, photo_credit, photo_credit_url")
    .eq("id", author.id)
    .single();
  return (
    <StudioFrame author={author} authors={authors} section="/profile">
      <AuthorProfileForm key={author.id} author={author} catalogue={catalogue} />
    </StudioFrame>
  );
}
