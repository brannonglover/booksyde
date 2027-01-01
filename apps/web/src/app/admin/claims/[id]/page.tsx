import { authorPath, searchAuthors } from "@booksyde/shared";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/author-access";
import { accountEmail } from "@/lib/author-claims";
import { STATUS_LABELS, when } from "../../claims";
import { ReviewForm } from "./review-form";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function ClaimPage(props: Props) {
  return (
    <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-border/40" />}>
      <Claim {...props} />
    </Suspense>
  );
}

const ACTIONS: Record<string, string> = {
  claim_approved: "Approved",
  claim_rejected: "Turned down",
  claim_more_info: "Asked for more",
  access_revoked: "Access revoked",
  book_request_approved: "Book request approved",
  book_request_rejected: "Book request turned down",
  announcement_hidden: "Update taken down",
  founding_given: "Made a Founding Author",
  founding_removed: "Founding Author mark removed",
  announcement_restored: "Update put back",
  announcement_kept: "Reported update left up",
};

async function Claim({ params, searchParams }: Props) {
  const [{ id }, { done }] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const { supabase } = await requireAdmin(`/admin/claims/${id}`);
  const { data: claim, error } = await supabase
    .from("author_claims")
    .select("*, authors ( id, name, slug, is_verified, open_library_id ), profiles ( username, display_name, created_at )")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!claim) notFound();

  const open = claim.status === "pending" || claim.status === "needs_info";
  const none = Promise.resolve({ data: null });
  const [email, { data: manager }, { data: rivals }, { data: log }, lookalikes] = await Promise.all([
    accountEmail(claim.user_id),
    claim.author_id
      ? supabase.from("author_managers").select("user_id, profiles ( username )").eq("author_id", claim.author_id).maybeSingle()
      : none,
    claim.author_id
      ? supabase
          .from("author_claims")
          .select("id, status, profiles ( username )")
          .eq("author_id", claim.author_id)
          .neq("id", id)
          .order("created_at", { ascending: false })
      : none,
    supabase
      .from("admin_log")
      .select("id, action, detail, created_at, profiles ( username )")
      .or(claim.author_id ? `claim_id.eq.${id},author_id.eq.${claim.author_id}` : `claim_id.eq.${id}`)
      .order("id", { ascending: false })
      .limit(30),
    open && !claim.author_id && claim.requested_name ? searchAuthors(supabase, claim.requested_name, 6) : [],
  ]);
  const other = manager && manager.user_id !== claim.user_id ? manager.profiles.username : null;

  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_22rem]">
      <div className="flex min-w-0 flex-col gap-8">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">{STATUS_LABELS[claim.status]}</p>
          <h1 className="mt-3 font-display text-5xl leading-none">{claim.authors?.name ?? claim.requested_name}</h1>
          <p className="mt-3 text-muted">
            {claim.authors ? (
              <Link href={authorPath(claim.authors)} className="text-accent underline underline-offset-4">
                Their page
              </Link>
            ) : (
              "Asking us to add them"
            )}{" "}
            · claimed {when(claim.created_at)} by{" "}
            <Link href={`/u/${claim.profiles.username}`} className="text-accent underline underline-offset-4">
              @{claim.profiles.username}
            </Link>
            {claim.profiles.display_name ? ` (${claim.profiles.display_name})` : ""}, who joined {when(claim.profiles.created_at)}
          </p>
        </header>

        {done ? (
          <p role="status" className="rounded-xl border border-success/40 bg-success/10 px-4 py-3 text-sm">
            Saved. {done === "emailed" ? "We’ve emailed them." : "The email didn’t go out, but they’ll see it in Author Studio."}
          </p>
        ) : null}
        {other ? (
          <p className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3">
            <strong>Disputed.</strong> @{other} manages this author now.
          </p>
        ) : null}
        {rivals?.length ? (
          <section>
            <h2 className="font-display text-2xl">Other claims for this author</h2>
            <ul className="mt-2">
              {rivals.map((r) => (
                <li key={r.id}>
                  <Link href={`/admin/claims/${r.id}`} className="text-accent underline underline-offset-4">
                    @{r.profiles.username}
                  </Link>{" "}
                  <span className="text-muted">· {STATUS_LABELS[r.status]}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <dl className="grid gap-5 [overflow-wrap:anywhere]">
          <Fact label="Signs in as" value={email} />
          <Fact label="Professional email" value={claim.contact_email} />
          <Fact label="Website" value={claim.website_url} link />
          <Fact label="Publisher page" value={claim.publisher_url} link />
          <Fact label="Social profile" value={claim.social_url} link />
          <Fact label="Books" value={claim.books} />
          <Fact label="Anything else" value={claim.details} />
          <Fact label="Founding Author" value={claim.wants_founding ? "They’d like to be one. Once they’re verified, you can add the mark under Authors." : null} />
          <Fact label="We last wrote" value={claim.reviewer_message} />
          <Fact label="They answered" value={claim.reply} />
        </dl>

        {log?.length ? (
          <section>
            <h2 className="font-display text-2xl">History</h2>
            <ol className="mt-2 flex flex-col gap-2 text-sm">
              {log.map((l) => (
                <li key={l.id}>
                  {ACTIONS[l.action] ?? l.action} by @{l.profiles?.username ?? "someone who’s left"} · {when(l.created_at)}
                </li>
              ))}
            </ol>
          </section>
        ) : null}
      </div>
      {open ? (
        <ReviewForm
          claimId={claim.id}
          newName={claim.author_id ? null : claim.requested_name}
          lookalikes={lookalikes.map((a) => ({ id: a.id, name: a.name, works: a.works, is_verified: a.is_verified }))}
          managedBy={other}
        />
      ) : null}
    </div>
  );
}

function Fact({ label, value, link = false }: { label: string; value: string | null; link?: boolean }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">{label}</dt>
      <dd className="mt-1 whitespace-pre-line">
        {link ? (
          <a href={value} target="_blank" rel="noopener noreferrer nofollow" className="text-accent underline underline-offset-4">
            {value}
          </a>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}
