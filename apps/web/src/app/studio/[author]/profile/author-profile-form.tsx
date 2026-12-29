"use client";

import { AUTHOR_SOCIALS, type AuthorPage, authorProfileSchema, cleanDescription } from "@booksyde/shared";
import { useActionState, useState } from "react";
import { Field, FormError } from "@/app/(auth)/fields";
import { AuthorHero, FeaturedBook, type HeroAuthor } from "@/components/author-hero";
import { submitWithoutReset } from "@/lib/submit-without-reset";
import { saveAuthorProfile, type StudioFormState } from "../../actions";
import { TextArea } from "../../text-area";
import { PictureField } from "./picture-field";

type Catalogue = { bio: string | null; photo_url: string | null; photo_credit: string | null; photo_credit_url: string | null } | null;

/** The author's page, field by field, with a preview of how readers will see it. Pictures save on their own as they're chosen. */
export function AuthorProfileForm({ author, catalogue }: { author: AuthorPage; catalogue: Catalogue }) {
  const own = author.own;
  const [dirty, setDirty] = useState(false);
  const [state, action, pending] = useActionState<StudioFormState, FormData>(async (prev, form) => {
    const next = await saveAuthorProfile(prev, form);
    if (next.saved) setDirty(false);
    return next;
  }, {});
  const [previewing, setPreviewing] = useState(false);
  const [photo, setPhoto] = useState(own?.photo_url ?? null);
  const [banner, setBanner] = useState(own?.banner_url ?? null);
  const [values, setValues] = useState<Record<string, string>>({
    bio: own?.bio ?? "",
    website_url: own?.website_url ?? "",
    newsletter_url: own?.newsletter_url ?? "",
    featured_work_id: own?.featured_work_id ?? "",
    ...Object.fromEntries((own?.socials ?? []).map((s) => [s.key, s.url])),
  });
  const set = (name: string, value: string) => {
    setValues((v) => ({ ...v, [name]: value }));
    setDirty(true);
  };
  const field = (name: string) => ({
    name,
    value: values[name] ?? "",
    onChange: (e: { target: { value: string } }) => set(name, e.target.value),
    error: state.fieldErrors?.[name],
  });

  return (
    <div className="flex flex-col gap-10">
      <form action={action} onSubmit={submitWithoutReset(action)} noValidate className="flex flex-col gap-8">
        <FormError message={state.error} />
        <input type="hidden" name="authorId" value={author.id} />
        <div className="grid gap-8 sm:grid-cols-[auto_1fr]">
          <PictureField authorId={author.id} which="photo" src={photo} onChange={setPhoto} />
          <PictureField authorId={author.id} which="banner" src={banner} onChange={setBanner} />
        </div>

        <TextArea
          label="Biography"
          rows={8}
          maxLength={5000}
          aside={<span className="text-xs text-muted">{(values.bio ?? "").length.toLocaleString("en-US")}/5,000</span>}
          hint={catalogue?.bio ? "Leave it blank to keep the catalogue’s biography." : "Leave an empty line between paragraphs."}
          {...field("bio")}
        />

        <fieldset id="links" className="grid scroll-mt-6 gap-6 sm:grid-cols-2">
          <legend className="mb-4 font-display text-3xl">Where to find you</legend>
          <Field label="Website" inputMode="url" autoCapitalize="none" placeholder="yourname.com" {...field("website_url")} />
          <Field label="Newsletter sign-up" inputMode="url" autoCapitalize="none" {...field("newsletter_url")} />
          {AUTHOR_SOCIALS.map((s) => (
            <Field key={s.key} label={s.label} autoCapitalize="none" spellCheck={false} placeholder="@yourname" {...field(s.key)} />
          ))}
        </fieldset>

        <div id="featured" className="flex scroll-mt-6 flex-col gap-1.5">
          <label htmlFor="featured_work_id" className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
            Featured book
          </label>
          <select
            id="featured_work_id"
            name="featured_work_id"
            value={values.featured_work_id ?? ""}
            onChange={(e) => set("featured_work_id", e.target.value)}
            className="w-full rounded-xl border border-border bg-surface-raised px-4 py-3 text-base text-text"
          >
            <option value="">None</option>
            {author.books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
                {b.first_published_year ? ` (${b.first_published_year})` : ""}
              </option>
            ))}
          </select>
          <p className="text-sm text-muted">Shown first on your page, for readers wondering where to start.</p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={pending}
            className="mt-2 min-w-48 rounded-full bg-primary px-6 py-3.5 font-semibold text-primary-text transition hover:opacity-90 disabled:opacity-60"
          >
            {pending ? "Saving…" : "Save"}
          </button>
          <button
            type="button"
            onClick={() => setPreviewing((p) => !p)}
            aria-expanded={previewing}
            className="mt-2 rounded-full border border-border px-6 py-3.5 font-semibold hover:border-accent hover:text-accent"
          >
            {previewing ? "Hide preview" : "Preview"}
          </button>
          <p role="status" className="mt-2 text-sm text-success">
            {state.saved && !dirty ? "✓ Saved. Your page is up to date." : ""}
          </p>
        </div>
      </form>

      {previewing ? <Preview author={author} catalogue={catalogue} values={values} photo={photo} banner={banner} /> : null}
    </div>
  );
}

function Preview({
  author,
  catalogue,
  values,
  photo,
  banner,
}: {
  author: AuthorPage;
  catalogue: Catalogue;
  values: Record<string, string>;
  photo: string | null;
  banner: string | null;
}) {
  // Links as they'd be saved; one that needs fixing is left out until it is.
  const link = (key: string) => {
    const parsed = authorProfileSchema.safeParse({ [key]: values[key] });
    return parsed.success ? ((parsed.data as Record<string, string | null>)[key] ?? null) : null;
  };
  const hero: HeroAuthor = {
    ...author,
    bio: values.bio?.trim() || (catalogue?.bio ? cleanDescription(catalogue.bio) : null),
    photo_url: photo ?? catalogue?.photo_url ?? null,
    photo_credit: photo ? null : (catalogue?.photo_credit ?? null),
    photo_credit_url: photo ? null : (catalogue?.photo_credit_url ?? null),
    own: {
      photo_url: photo,
      banner_url: banner,
      website_url: link("website_url"),
      newsletter_url: link("newsletter_url"),
      socials: AUTHOR_SOCIALS.flatMap(({ key, label }) => {
        const url = link(key);
        return url ? [{ key, label, url }] : [];
      }),
    },
  };
  const featured = author.books.find((b) => b.id === values.featured_work_id);
  return (
    <section aria-label="Preview" className="flex flex-col gap-10 rounded-3xl border-2 border-dashed border-border p-5 sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-muted">Preview: how readers will see it</p>
      <AuthorHero author={hero} books={author.books.length} as="h2" />
      {featured ? <FeaturedBook book={featured} author={author.name} /> : null}
    </section>
  );
}
