-- Author Studio, part one: authors claim their catalogue record and look after
-- their own page.
--
-- - author_claims: a reader says "this author is me" and shows why. An admin
--   approves, turns down or asks for more. What they send is seen only by them
--   and admins.
-- - author_managers: who may act for which author. Every author-side write is
--   checked against it, author by author. One manager per author for now
--   (author_managers_one_each); a reader may manage several (pen names).
--   Private: a pen name's page must never say which reader is behind it.
-- - author_profiles: what the author says about themselves, kept apart from the
--   catalogue's own row, so importers and the daily author job can't overwrite
--   it and taking access away brings the catalogue's version back.
-- - authors.is_verified (the badge, kept by trigger) and authors.slug (a
--   readable address, given on approval and kept for good).
-- - admin_log: who decided what.
-- - the author-media bucket for photos and banners.

create type public.author_claim_status as enum ('pending', 'needs_info', 'approved', 'rejected', 'revoked');

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

-- -----------------------------------------------------------------------------
-- The catalogue's side: badge and address
-- -----------------------------------------------------------------------------
alter table public.authors
  add column is_verified boolean not null default false,
  add column slug text unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

-- Librarians may edit authors, but the badge and address come only from an
-- approved claim (whose functions run as the owner, not as the reader).
create function public.guard_author_verification()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.is_verified := false;
    new.slug := null;
  elsif new.is_verified is distinct from old.is_verified or new.slug is distinct from old.slug then
    raise exception 'Verification comes from an approved claim' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger authors_guard_verification before insert or update on public.authors
  for each row execute function public.guard_author_verification();

-- "Zoë O'Neill" → "zoe-oneill", with a number when that's taken.
create function public.author_slug_for(p_author uuid)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_base text;
  v_slug text;
  n integer := 1;
begin
  select regexp_replace(lower(normalize(a.name, NFD)), '[^a-z0-9\s-]', '', 'g') into v_base
    from public.authors a where a.id = p_author;
  v_base := trim(both '-' from left(regexp_replace(trim(v_base), '[\s-]+', '-', 'g'), 60));
  -- A name with no Latin letters.
  if coalesce(v_base, '') = '' then
    v_base := 'author-' || left(p_author::text, 8);
  end if;
  v_slug := v_base;
  while exists (select 1 from public.authors a where a.slug = v_slug and a.id <> p_author) loop
    n := n + 1;
    v_slug := v_base || '-' || n;
  end loop;
  return v_slug;
end;
$$;

-- -----------------------------------------------------------------------------
-- Who may act for an author
-- -----------------------------------------------------------------------------
create table public.author_managers (
  author_id  uuid not null references public.authors (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (author_id, user_id)
);
create unique index author_managers_one_each on public.author_managers (author_id);
create index author_managers_user_idx on public.author_managers (user_id);

alter table public.author_managers enable row level security;
create policy "See your own authors" on public.author_managers
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
-- Written only by review_author_claim() and revoke_author_access().
revoke all on public.author_managers from anon, authenticated;
grant select on public.author_managers to authenticated;

create function public.is_author_manager(target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.author_managers m where m.author_id = target and m.user_id = auth.uid());
$$;

-- The badge follows the manager, including when their account is deleted.
create function public.refresh_author_verified()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_author uuid := coalesce(new.author_id, old.author_id);
begin
  update public.authors a
     set is_verified = exists (select 1 from public.author_managers m where m.author_id = v_author)
   where a.id = v_author;
  return null;
end;
$$;

create trigger author_managers_refresh_verified after insert or delete on public.author_managers
  for each row execute function public.refresh_author_verified();

-- -----------------------------------------------------------------------------
-- The author's own page
-- -----------------------------------------------------------------------------
-- {"instagram": "https://…"}: known places only, https only, since these become links.
create function public.valid_author_socials(links jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case when jsonb_typeof(links) <> 'object' then false else not exists (
    select 1 from jsonb_each(links) l
     where l.key not in ('instagram', 'tiktok', 'facebook', 'threads', 'bluesky', 'x', 'youtube')
        or jsonb_typeof(l.value) <> 'string'
        or (l.value #>> '{}') !~ '^https://[^\s<>"]{3,250}$'
  ) end;
$$;

create table public.author_profiles (
  author_id        uuid primary key references public.authors (id) on delete cascade,
  bio              text check (char_length(bio) between 1 and 5000),
  -- Files in the author-media bucket, as "<author id>/<file>". Paths, not
  -- addresses, so a page can only ever show pictures we hold.
  photo_path       text check (photo_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]+\.(jpg|png|webp)$'),
  banner_path      text check (banner_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]+\.(jpg|png|webp)$'),
  website_url      text check (website_url ~ '^https://[^\s<>"]{3,250}$'),
  newsletter_url   text check (newsletter_url ~ '^https://[^\s<>"]{3,250}$'),
  socials          jsonb not null default '{}'::jsonb check (public.valid_author_socials(socials)),
  featured_work_id uuid references public.works (id) on delete set null,
  updated_at       timestamptz not null default now()
);
create index author_profiles_featured_idx on public.author_profiles (featured_work_id) where featured_work_id is not null;

create trigger author_profiles_updated_at before update on public.author_profiles
  for each row execute function public.set_updated_at();

create function public.check_featured_work()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.featured_work_id is not null and not exists (
    select 1 from public.work_contributors wc
     where wc.work_id = new.featured_work_id and wc.author_id = new.author_id and wc.role = 'author'
  ) then
    raise exception 'The featured book has to be one of theirs' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger author_profiles_check_featured before insert or update of featured_work_id on public.author_profiles
  for each row execute function public.check_featured_work();

alter table public.author_profiles enable row level security;
-- Shown only while someone verified stands behind it.
create policy "Verified authors' pages are public" on public.author_profiles
  for select using (
    exists (select 1 from public.authors a where a.id = author_id and a.is_verified)
    or (select public.is_admin())
  );
create policy "Authors edit their own page" on public.author_profiles
  for update to authenticated
  using (public.is_author_manager(author_id)) with check (public.is_author_manager(author_id));
-- The row is made on approval; authors only fill it in.
revoke insert, update, delete, truncate on public.author_profiles from anon, authenticated;
grant update (bio, photo_path, banner_path, website_url, newsletter_url, socials, featured_work_id)
  on public.author_profiles to authenticated;

-- -----------------------------------------------------------------------------
-- Claims
-- -----------------------------------------------------------------------------
create table public.author_claims (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (id) on delete cascade,
  -- Null while asking for an author we don't have; set when it's approved.
  author_id        uuid references public.authors (id) on delete cascade,
  requested_name   text check (char_length(requested_name) between 2 and 120),
  -- How we can tell it's them. Private to them and admins.
  website_url      text check (website_url ~ '^https?://[^\s<>"]{3,250}$'),
  publisher_url    text check (publisher_url ~ '^https?://[^\s<>"]{3,250}$'),
  contact_email    text check (char_length(contact_email) <= 254),
  social_url       text check (social_url ~ '^https?://[^\s<>"]{3,250}$'),
  books            text check (char_length(books) <= 1000),
  details          text check (char_length(details) <= 2000),
  status           public.author_claim_status not null default 'pending',
  -- What the reviewer last wrote to them, and what they wrote back.
  reviewer_message text check (char_length(reviewer_message) <= 2000),
  reply            text check (char_length(reply) <= 4000),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  decided_at       timestamptz,
  check (author_id is not null or requested_name is not null)
);

-- One open claim each per author. Two readers may both have one open: that's a
-- dispute, which the admin sees and settles.
create unique index author_claims_one_open on public.author_claims (user_id, author_id)
  where status in ('pending', 'needs_info') and author_id is not null;
create unique index author_claims_one_open_new on public.author_claims (user_id, lower(requested_name))
  where status in ('pending', 'needs_info') and author_id is null;
create index author_claims_queue_idx on public.author_claims (status, created_at);
create index author_claims_author_idx on public.author_claims (author_id);

create trigger author_claims_updated_at before update on public.author_claims
  for each row execute function public.set_updated_at();

alter table public.author_claims enable row level security;
create policy "See your own claims" on public.author_claims
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
-- Written only through the functions below.
revoke all on public.author_claims from anon, authenticated;
grant select on public.author_claims to authenticated;

create table public.admin_log (
  id         bigint generated always as identity primary key,
  actor_id   uuid references public.profiles (id) on delete set null,
  action     text not null,
  author_id  uuid references public.authors (id) on delete set null,
  claim_id   uuid references public.author_claims (id) on delete set null,
  detail     jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index admin_log_author_idx on public.admin_log (author_id, created_at desc);

alter table public.admin_log enable row level security;
create policy "Admins read the log" on public.admin_log
  for select to authenticated using ((select public.is_admin()));
revoke all on public.admin_log from anon, authenticated;
grant select on public.admin_log to authenticated;

/* Claims an author for the caller, or asks for one we don't have. Returns the claim's id. */
create function public.submit_author_claim(
  p_author uuid default null,
  p_name text default null,
  p_website text default null,
  p_publisher text default null,
  p_email text default null,
  p_social text default null,
  p_books text default null,
  p_details text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_id uuid;
begin
  if v_user is null then
    raise exception 'signed_out' using errcode = '42501';
  end if;
  -- One at a time per reader, so the count below holds.
  perform pg_advisory_xact_lock(hashtextextended('author_claim:' || v_user::text, 0));
  if p_author is not null and not exists (select 1 from public.authors a where a.id = p_author) then
    raise exception 'no_such_author';
  end if;
  if exists (select 1 from public.author_managers m where m.author_id = p_author and m.user_id = v_user) then
    raise exception 'already_yours';
  end if;
  if coalesce(nullif(btrim(p_website), ''), nullif(btrim(p_publisher), ''), nullif(btrim(p_email), ''),
              nullif(btrim(p_social), ''), nullif(btrim(p_details), '')) is null then
    raise exception 'no_evidence';
  end if;
  if (select count(*) from public.author_claims c
       where c.user_id = v_user and c.status in ('pending', 'needs_info')) >= 5 then
    raise exception 'too_many_claims';
  end if;

  insert into public.author_claims
    (user_id, author_id, requested_name, website_url, publisher_url, contact_email, social_url, books, details)
  values
    (v_user, p_author, case when p_author is null then nullif(btrim(p_name), '') end,
     nullif(btrim(p_website), ''), nullif(btrim(p_publisher), ''), nullif(btrim(p_email), ''),
     nullif(btrim(p_social), ''), nullif(btrim(p_books), ''), nullif(btrim(p_details), ''))
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'already_claimed';
end;
$$;

/* Answers a reviewer's question; the claim goes back in the queue. */
create function public.answer_author_claim(p_claim uuid, p_reply text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if nullif(btrim(p_reply), '') is null then
    raise exception 'empty_reply';
  end if;
  update public.author_claims c
     -- Every answer is kept, so a second question doesn't lose the first reply.
     set reply = right(concat_ws(E'\n\n', c.reply, btrim(p_reply)), 4000), status = 'pending'
   where c.id = p_claim and c.user_id = auth.uid() and c.status = 'needs_info';
  if not found then
    raise exception 'not_waiting';
  end if;
end;
$$;

/*
 * An admin's decision: 'approve', 'reject' or 'ask'.
 *
 * Approving a request for a new author uses p_author when the author turns out
 * to be on file, and otherwise adds them. Approving an author someone else
 * manages fails unless p_transfer says to move it.
 */
create function public.review_author_claim(
  p_claim uuid,
  p_decision text,
  p_message text default null,
  p_author uuid default null,
  p_transfer boolean default false
)
returns table (author_id uuid, transferred_from uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claim public.author_claims;
  v_author uuid;
  v_holder uuid;
  v_message text := nullif(btrim(p_message), '');
begin
  if not public.is_admin() then
    raise exception 'admins_only' using errcode = '42501';
  end if;
  select * into v_claim from public.author_claims c where c.id = p_claim for update;
  if not found or v_claim.status not in ('pending', 'needs_info') then
    raise exception 'not_open';
  end if;

  if p_decision in ('ask', 'reject') then
    if v_message is null then
      raise exception 'message_needed';
    end if;
    update public.author_claims c
       set status = case p_decision when 'ask' then 'needs_info' else 'rejected' end::public.author_claim_status,
           reviewer_message = v_message,
           decided_at = case p_decision when 'reject' then now() end
     where c.id = p_claim;
    insert into public.admin_log (actor_id, action, author_id, claim_id, detail)
    values (auth.uid(), case p_decision when 'ask' then 'claim_more_info' else 'claim_rejected' end,
            v_claim.author_id, p_claim, jsonb_build_object('message', v_message));
    return query select v_claim.author_id, null::uuid;
    return;
  elsif p_decision is distinct from 'approve' then
    raise exception 'unknown_decision';
  end if;

  v_author := coalesce(v_claim.author_id, p_author);
  if v_author is null then
    insert into public.authors (name) values (v_claim.requested_name) returning id into v_author;
  end if;
  -- Hold the author, so two approvals can't cross.
  perform 1 from public.authors a where a.id = v_author for update;
  if not found then
    raise exception 'no_such_author';
  end if;

  select m.user_id into v_holder from public.author_managers m where m.author_id = v_author;
  if v_holder is not null and v_holder <> v_claim.user_id then
    if not p_transfer then
      raise exception 'already_managed';
    end if;
    delete from public.author_managers m where m.author_id = v_author;
    update public.author_claims c
       set status = 'revoked', decided_at = now(), reviewer_message = null
     where c.author_id = v_author and c.user_id = v_holder and c.status = 'approved';
  end if;

  -- What someone else wrote on this page isn't handed on.
  if v_holder is distinct from v_claim.user_id and (select c.user_id from public.author_claims c
       where c.author_id = v_author and c.status = 'revoked'
       order by c.decided_at desc limit 1) is distinct from v_claim.user_id then
    delete from public.author_profiles p where p.author_id = v_author;
  end if;

  insert into public.author_managers (author_id, user_id) values (v_author, v_claim.user_id)
  on conflict do nothing;
  insert into public.author_profiles (author_id) values (v_author) on conflict do nothing;
  update public.authors a set slug = public.author_slug_for(v_author) where a.id = v_author and a.slug is null;

  update public.author_claims c
     set status = 'approved', author_id = v_author, reviewer_message = v_message, decided_at = now()
   where c.id = p_claim;
  insert into public.admin_log (actor_id, action, author_id, claim_id, detail)
  values (auth.uid(), 'claim_approved', v_author, p_claim,
          jsonb_strip_nulls(jsonb_build_object(
            'user_id', v_claim.user_id,
            'message', v_message,
            'new_author', case when v_claim.author_id is null and p_author is null then true end,
            'transferred_from', case when v_holder <> v_claim.user_id then v_holder end)));

  return query select v_author, case when v_holder <> v_claim.user_id then v_holder end;
end;
$$;

/* Takes an author's page back from whoever manages it. Returns who that was. */
create function public.revoke_author_access(p_author uuid, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_holder uuid;
begin
  if not public.is_admin() then
    raise exception 'admins_only' using errcode = '42501';
  end if;
  if nullif(btrim(p_reason), '') is null then
    raise exception 'message_needed';
  end if;
  delete from public.author_managers m where m.author_id = p_author returning m.user_id into v_holder;
  if v_holder is null then
    raise exception 'not_managed';
  end if;
  update public.author_claims c
     set status = 'revoked', decided_at = now(), reviewer_message = btrim(p_reason)
   where c.author_id = p_author and c.user_id = v_holder and c.status = 'approved';
  insert into public.admin_log (actor_id, action, author_id, detail)
  values (auth.uid(), 'access_revoked', p_author, jsonb_build_object('user_id', v_holder, 'message', btrim(p_reason)));
  return v_holder;
end;
$$;

revoke execute on function public.author_slug_for(uuid) from public, anon, authenticated;
revoke execute on function public.submit_author_claim(uuid, text, text, text, text, text, text, text) from public, anon;
revoke execute on function public.answer_author_claim(uuid, text) from public, anon;
revoke execute on function public.review_author_claim(uuid, text, text, uuid, boolean) from public, anon;
revoke execute on function public.revoke_author_access(uuid, text) from public, anon;
grant execute on function public.submit_author_claim(uuid, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.answer_author_claim(uuid, text) to authenticated;
grant execute on function public.review_author_claim(uuid, text, text, uuid, boolean) to authenticated;
grant execute on function public.revoke_author_access(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Photos and banners: "<author id>/…", written by that author's manager
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('author-media', 'author-media', true, 4194304, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "Authors see their own media" on storage.objects for select to authenticated
  using (bucket_id = 'author-media' and exists (
    select 1 from public.author_managers m
     where m.user_id = (select auth.uid()) and m.author_id::text = (storage.foldername(name))[1]));
create policy "Authors upload their own media" on storage.objects for insert to authenticated
  with check (bucket_id = 'author-media' and exists (
    select 1 from public.author_managers m
     where m.user_id = (select auth.uid()) and m.author_id::text = (storage.foldername(name))[1]));
create policy "Authors remove their own media" on storage.objects for delete to authenticated
  using (bucket_id = 'author-media' and exists (
    select 1 from public.author_managers m
     where m.user_id = (select auth.uid()) and m.author_id::text = (storage.foldername(name))[1]));

-- -----------------------------------------------------------------------------
-- Merging duplicates keeps all of this
-- -----------------------------------------------------------------------------
-- As in 20261211000000_merge_authors.sql, and a claimed page moves with its
-- author. Two authors managed by two people aren't ours to fold together.
create or replace function public.merge_authors(p_keep uuid, p_dupe uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_dupe public.authors;
  v_keep_managed boolean;
  v_dupe_managed boolean;
begin
  if p_keep = p_dupe then
    raise exception 'merge_authors: keep and dupe are the same author (%)', p_keep;
  end if;
  perform 1 from public.authors where id = p_keep;
  if not found then
    raise exception 'merge_authors: no author % to keep', p_keep;
  end if;
  select * into v_dupe from public.authors where id = p_dupe;
  if not found then
    raise exception 'merge_authors: no duplicate author %', p_dupe;
  end if;

  v_keep_managed := exists (select 1 from public.author_managers m where m.author_id = p_keep);
  v_dupe_managed := exists (select 1 from public.author_managers m where m.author_id = p_dupe);
  if v_keep_managed and v_dupe_managed then
    raise exception 'merge_authors: % and % are both claimed; revoke one first', p_keep, p_dupe;
  end if;

  -- Credits: a work crediting both keeps keep's credit (and the earlier position).
  update public.work_contributors k
     set position = least(k.position, d.position)
    from public.work_contributors d
   where k.author_id = p_keep and d.author_id = p_dupe
     and d.work_id = k.work_id and d.role = k.role;
  insert into public.work_contributors (work_id, author_id, role, position)
  select wc.work_id, p_keep, wc.role, wc.position
    from public.work_contributors wc
   where wc.author_id = p_dupe
  on conflict (work_id, author_id, role) do nothing;
  delete from public.work_contributors where author_id = p_dupe;

  -- Follows: a reader following both keeps the older follow.
  insert into public.author_follows (user_id, author_id, created_at)
  select af.user_id, p_keep, af.created_at
    from public.author_follows af
   where af.author_id = p_dupe
  on conflict (user_id, author_id) do update
    set created_at = least(public.author_follows.created_at, excluded.created_at);
  delete from public.author_follows where author_id = p_dupe;

  update public.news_items set author_id = p_keep where author_id = p_dupe;

  -- The claimed page, after the credits so its featured book is keep's by now.
  if v_dupe_managed then
    delete from public.author_profiles where author_id = p_keep;
    update public.author_profiles set author_id = p_keep where author_id = p_dupe;
    insert into public.author_managers (author_id, user_id, created_at)
    select p_keep, m.user_id, m.created_at from public.author_managers m where m.author_id = p_dupe;
    delete from public.author_managers where author_id = p_dupe;
  end if;
  delete from public.author_claims d
   where d.author_id = p_dupe and d.status in ('pending', 'needs_info')
     and exists (select 1 from public.author_claims k
                  where k.author_id = p_keep and k.user_id = d.user_id and k.status in ('pending', 'needs_info'));
  update public.author_claims set author_id = p_keep where author_id = p_dupe;
  update public.admin_log set author_id = p_keep where author_id = p_dupe;

  -- Dupe goes before keep is filled in: open_library_id and slug are unique, and
  -- keep may take dupe's when it has none of its own.
  delete from public.authors where id = p_dupe;

  -- Keep's own fields win; dupe only fills what keep lacks. The claimed page's address goes with it.
  update public.authors k
     set bio                  = coalesce(k.bio, v_dupe.bio),
         photo_url            = coalesce(k.photo_url, v_dupe.photo_url),
         photo_credit         = case when k.photo_url is null then v_dupe.photo_credit else k.photo_credit end,
         photo_credit_url     = case when k.photo_url is null then v_dupe.photo_credit_url else k.photo_credit_url end,
         birth_date           = coalesce(k.birth_date, v_dupe.birth_date),
         death_date           = coalesce(k.death_date, v_dupe.death_date),
         open_library_id      = coalesce(k.open_library_id, v_dupe.open_library_id),
         slug                 = case when v_dupe_managed then coalesce(v_dupe.slug, k.slug) else coalesce(k.slug, v_dupe.slug) end,
         -- The books Open Library files under dupe's record were never
         -- fetched for keep, so the daily author job should look again soon.
         catalogue_checked_at = case when v_dupe.open_library_id is null then k.catalogue_checked_at end
   where k.id = p_keep;
end;
$$;

-- merge_works() deletes the duplicate work, which would clear a featured book.
-- This wraps it, rather than repeating it, to carry the pick across.
alter function public.merge_works(uuid, uuid) rename to merge_works_rows;

create function public.merge_works(p_keep uuid, p_dupe uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_featured_by uuid[] := array(select p.author_id from public.author_profiles p where p.featured_work_id = p_dupe);
begin
  perform public.merge_works_rows(p_keep, p_dupe);
  update public.author_profiles p
     set featured_work_id = p_keep
   where p.author_id = any (v_featured_by)
     and exists (select 1 from public.work_contributors wc
                  where wc.work_id = p_keep and wc.author_id = p.author_id and wc.role = 'author');
end;
$$;

revoke execute on function public.merge_works(uuid, uuid) from public, anon, authenticated;
grant execute on function public.merge_works(uuid, uuid) to service_role;
