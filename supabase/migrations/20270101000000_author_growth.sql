-- =============================================================================
-- Author Studio, phase 1D: what authors can see, and what they can share.
--
-- - author_redirects, work_redirects: addresses that merging duplicates retired.
--   They're on printed QR codes and other people's websites, so they keep working.
-- - author_promo_visits_daily: visits from an author's own links, per day, with
--   nothing about who.
-- - author_referrals: which author's link a new reader joined through. Nobody can
--   read it; the author only ever sees how many.
-- - author_insights(): everything on the Insights page, for the author's manager.
--   Totals only. A book on fewer than five shelves isn't split into want to
--   read, reading and read, since that could point at someone.
-- - authors.is_founding: the Founding Author mark, given by an admin.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Old addresses
-- -----------------------------------------------------------------------------
create table public.author_redirects (
  -- A merged author's id, or a readable address nobody uses any more.
  address    text primary key,
  author_id  uuid not null references public.authors (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index author_redirects_author_idx on public.author_redirects (author_id);
create table public.work_redirects (
  old_id     uuid primary key,
  work_id    uuid not null references public.works (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index work_redirects_work_idx on public.work_redirects (work_id);

alter table public.author_redirects enable row level security;
alter table public.work_redirects enable row level security;
create policy "Old addresses are public" on public.author_redirects for select using (true);
create policy "Old addresses are public" on public.work_redirects for select using (true);
-- Written only by the merge functions.
revoke all on public.author_redirects, public.work_redirects from anon, authenticated;
grant select on public.author_redirects, public.work_redirects to anon, authenticated;

-- As in 20261229000000_author_studio.sql, and never an address that still leads to someone else.
create or replace function public.author_slug_for(p_author uuid)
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
  while exists (select 1 from public.authors a where a.slug = v_slug and a.id <> p_author)
     or exists (select 1 from public.author_redirects r where r.address = v_slug and r.author_id <> p_author) loop
    n := n + 1;
    v_slug := v_base || '-' || n;
  end loop;
  return v_slug;
end;
$$;

-- -----------------------------------------------------------------------------
-- Founding Authors
-- -----------------------------------------------------------------------------
alter table public.authors add column is_founding boolean not null default false;
-- Asked to be considered, when claiming.
alter table public.author_claims add column wants_founding boolean not null default false;

create policy "Ask to be a Founding Author" on public.author_claims
  for update to authenticated
  using (user_id = (select auth.uid()) and status in ('pending', 'needs_info'))
  with check (user_id = (select auth.uid()));
grant update (wants_founding) on public.author_claims to authenticated;

-- As in 20261229000000_author_studio.sql, and the founding mark is guarded with the badge.
create or replace function public.guard_author_verification()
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
    new.is_founding := false;
    new.slug := null;
  elsif new.is_verified is distinct from old.is_verified or new.slug is distinct from old.slug
     or new.is_founding is distinct from old.is_founding then
    raise exception 'Verification comes from an approved claim' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- The mark is for the person as much as the page, so it goes when they do.
create or replace function public.refresh_author_verified()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_author uuid := coalesce(new.author_id, old.author_id);
  v_managed boolean := exists (select 1 from public.author_managers m where m.author_id = v_author);
begin
  update public.authors a
     set is_verified = v_managed, is_founding = a.is_founding and v_managed
   where a.id = v_author;
  return null;
end;
$$;

create function public.set_founding_author(p_author uuid, p_founding boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admins_only' using errcode = '42501';
  end if;
  update public.authors a set is_founding = p_founding
   where a.id = p_author and a.is_verified and a.is_founding <> p_founding;
  if found then
    insert into public.admin_log (actor_id, action, author_id)
    values (auth.uid(), case when p_founding then 'founding_given' else 'founding_removed' end, p_author);
  elsif not exists (select 1 from public.authors a where a.id = p_author and a.is_verified) then
    raise exception 'not_managed';
  end if;
end;
$$;
revoke execute on function public.set_founding_author(uuid, boolean) from public, anon;
grant execute on function public.set_founding_author(uuid, boolean) to authenticated;

-- -----------------------------------------------------------------------------
-- Visits and new readers from authors' own links (…?from=their-address)
-- -----------------------------------------------------------------------------
create table public.author_promo_visits_daily (
  author_id uuid not null references public.authors (id) on delete cascade,
  day       date not null default current_date,
  visits    integer not null default 1,
  primary key (author_id, day)
);
create table public.author_referrals (
  -- One author each, and only when they join.
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  author_id  uuid not null references public.authors (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index author_referrals_author_idx on public.author_referrals (author_id, created_at);
alter table public.author_promo_visits_daily enable row level security;
alter table public.author_referrals enable row level security;
revoke all on public.author_promo_visits_daily, public.author_referrals from anon, authenticated;

/* The verified author a link's "from" names: a readable address or an id, current or old. */
create function public.promoting_author(p_from text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.id from public.authors a
   where a.is_verified
     and a.id = coalesce(
       (select s.id from public.authors s where s.slug = lower(p_from)),
       (select r.author_id from public.author_redirects r where r.address = lower(p_from)),
       case when p_from ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then p_from::uuid end);
$$;

/* Counts a visit from an author's link. Returns the author, or null when it isn't one (or is the author looking). */
create function public.count_promo_visit(p_from text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_author uuid := public.promoting_author(p_from);
begin
  if v_author is null or public.is_author_manager(v_author) then
    return null;
  end if;
  insert into public.author_promo_visits_daily as d (author_id) values (v_author)
  on conflict (author_id, day) do update set visits = d.visits + 1;
  return v_author;
end;
$$;

/* Remembers whose link the caller joined through. New accounts only, once. Returns the author when it counted. */
create function public.record_author_referral(p_from text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_author uuid := public.promoting_author(p_from);
begin
  if v_author is null
     or not exists (select 1 from public.profiles p where p.id = auth.uid() and p.created_at > now() - interval '2 hours') then
    return null;
  end if;
  insert into public.author_referrals (user_id, author_id) values (auth.uid(), v_author) on conflict do nothing;
  return case when found then v_author end;
end;
$$;

revoke execute on function public.promoting_author(text) from public, anon, authenticated;
revoke execute on function public.count_promo_visit(text) from public;
revoke execute on function public.record_author_referral(text) from public, anon;
grant execute on function public.count_promo_visit(text) to anon, authenticated;
grant execute on function public.record_author_referral(text) to authenticated;

-- -----------------------------------------------------------------------------
-- Insights
-- -----------------------------------------------------------------------------
/*
 * weeks: twelve runs of seven days, the last ending today. `views` and `clicks`
 *   are null for weeks before we counted them; `follows` are those who still follow.
 * books: the author's books. want, reading and finished are null while fewer than
 *   five readers have shelved it, and those books are left out of the totals too.
 */
create function public.author_insights(p_author uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  -- When 20261230000000_author_books.sql went live and daily totals began.
  v_counting_since constant date := '2026-12-29';
  v_result jsonb;
begin
  if not public.is_author_manager(p_author) then
    raise exception 'not_yours' using errcode = '42501';
  end if;
  with mine as materialized (
    select distinct wc.work_id from public.work_contributors wc where wc.author_id = p_author and wc.role = 'author'
  ),
  spans as (
    select n, current_date - 7 * n - 6 as starts, current_date - 7 * n as ends from generate_series(0, 11) n
  ),
  weeks as (
    select s.starts, s.ends,
      case when s.ends >= v_counting_since then
        (select coalesce(sum(d.views), 0) from public.author_views_daily d
          where d.author_id = p_author and d.day between s.starts and s.ends) end as views,
      case when s.ends >= v_counting_since then
        (select coalesce(sum(d.clicks), 0) from public.work_buy_clicks_daily d
          where d.work_id in (select m.work_id from mine m) and d.day between s.starts and s.ends) end as clicks,
      (select count(*) from public.author_follows f
        where f.author_id = p_author and f.created_at >= s.starts and f.created_at < s.ends + 1) as follows,
      (select coalesce(sum(d.visits), 0) from public.author_promo_visits_daily d
        where d.author_id = p_author and d.day between s.starts and s.ends) as visits
      from spans s
  ),
  shelves as (
    select ub.work_id, count(*) as readers,
           count(*) filter (where ub.status = 'want_to_read') as want,
           count(*) filter (where ub.status = 'reading') as reading,
           count(*) filter (where ub.status = 'read') as finished
      from public.user_books ub where ub.work_id in (select m.work_id from mine m)
     group by ub.work_id
  ),
  books as (
    select w.id, w.title, w.cover_url, w.cover_color, w.avg_rating, w.ratings_count,
           coalesce(s.readers, 0) as readers,
           case when s.readers >= 5 then s.want end as want,
           case when s.readers >= 5 then s.reading end as reading,
           case when s.readers >= 5 then s.finished end as finished,
           (select count(*) from public.reviews r where r.work_id = w.id and nullif(btrim(r.body), '') is not null) as reviews,
           (select coalesce(sum(d.clicks), 0) from public.work_buy_clicks_daily d
             where d.work_id = w.id and d.day > current_date - 28) as clicks
      from mine m
      join public.works w on w.id = m.work_id
      left join shelves s on s.work_id = w.id
  )
  select jsonb_build_object(
    'weeks', (select jsonb_agg(to_jsonb(x) order by x.starts) from weeks x),
    'books', (select coalesce(jsonb_agg(to_jsonb(b) order by b.readers desc, b.title, b.id), '[]'::jsonb) from books b),
    'counting_since', v_counting_since,
    'new_readers', (select count(*) from public.author_referrals r where r.author_id = p_author)
  ) into v_result;
  return v_result;
end;
$$;
revoke execute on function public.author_insights(uuid) from public, anon;
grant execute on function public.author_insights(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Merging duplicates keeps all of this
-- -----------------------------------------------------------------------------
create or replace function public.merge_authors(p_keep uuid, p_dupe uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_slugs text[] := array(select a.slug from public.authors a where a.id in (p_keep, p_dupe) and a.slug is not null);
  v_founding boolean := exists (select 1 from public.authors a where a.id in (p_keep, p_dupe) and a.is_founding);
begin
  -- First, so losing the duplicate's manager row doesn't withdraw them.
  update public.catalog_requests set author_id = p_keep where author_id = p_dupe;
  insert into public.author_views_daily as k (author_id, day, views)
  select p_keep, d.day, d.views from public.author_views_daily d where d.author_id = p_dupe
  on conflict (author_id, day) do update set views = k.views + excluded.views;
  insert into public.author_promo_visits_daily as k (author_id, day, visits)
  select p_keep, d.day, d.visits from public.author_promo_visits_daily d where d.author_id = p_dupe
  on conflict (author_id, day) do update set visits = k.visits + excluded.visits;
  update public.author_referrals set author_id = p_keep where author_id = p_dupe;
  update public.notifications set author_id = p_keep where author_id = p_dupe;
  update public.announcement_posts set author_id = p_keep where author_id = p_dupe;
  update public.author_redirects set author_id = p_keep where author_id = p_dupe;
  perform public.merge_authors_rows(p_keep, p_dupe);

  -- Whatever led to either of them still leads here.
  insert into public.author_redirects (address, author_id)
  select x.address, p_keep from unnest(v_slugs || p_dupe::text) x (address)
   where not exists (select 1 from public.authors a where a.slug = x.address)
  on conflict (address) do update set author_id = excluded.author_id;
  update public.authors a set is_founding = true where a.id = p_keep and v_founding and a.is_verified;
end;
$$;

create or replace function public.merge_works(p_keep uuid, p_dupe uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_featured_by uuid[] := array(select p.author_id from public.author_profiles p where p.featured_work_id = p_dupe);
  v_updates uuid[] := array(select a.id from public.author_announcements a where a.work_id = p_dupe);
  v_dupe public.works;
begin
  select * into v_dupe from public.works w where w.id = p_dupe;
  -- Addresses that led to dupe lead to keep from now on.
  update public.work_redirects set work_id = p_keep where work_id = p_dupe;
  -- Two open corrections for one book: keep's stands.
  update public.catalog_requests d set status = 'withdrawn', decided_at = now()
   where d.work_id = p_dupe and d.kind = 'correction' and d.status = 'pending'
     and exists (select 1 from public.catalog_requests k
                  where k.work_id = p_keep and k.author_id = d.author_id and k.kind = 'correction' and k.status = 'pending');
  update public.catalog_requests set work_id = p_keep where work_id = p_dupe;
  insert into public.author_book_links (author_id, work_id, links)
  select l.author_id, p_keep, l.links from public.author_book_links l where l.work_id = p_dupe
  on conflict do nothing;
  insert into public.work_buy_clicks_daily as k (work_id, day, clicks)
  select p_keep, d.day, d.clicks from public.work_buy_clicks_daily d where d.work_id = p_dupe
  on conflict (work_id, day) do update set clicks = k.clicks + excluded.clicks;
  update public.news_items set work_id = p_keep where work_id = p_dupe;
  insert into public.release_reminders (user_id, work_id, created_at)
  select r.user_id, p_keep, r.created_at from public.release_reminders r where r.work_id = p_dupe
  on conflict do nothing;
  -- A notice about each is a notice twice: keep's stands.
  delete from public.notifications d
   where d.work_id = p_dupe
     and exists (select 1 from public.notifications k
                  where k.user_id = d.user_id and k.event_key = replace(d.event_key, p_dupe::text, p_keep::text) and k.id <> d.id);
  update public.notifications d
     set work_id = p_keep, event_key = replace(d.event_key, p_dupe::text, p_keep::text)
   where d.work_id = p_dupe;

  perform public.merge_works_rows(p_keep, p_dupe);
  insert into public.work_redirects (old_id, work_id) values (p_dupe, p_keep);

  update public.works w
     set release_date = v_dupe.release_date, release_confirmed = v_dupe.release_confirmed
   where w.id = p_keep and w.release_date is null and v_dupe.release_date is not null;
  update public.author_profiles p
     set featured_work_id = p_keep
   where p.author_id = any (v_featured_by)
     and public.is_credited(p.author_id, p_keep);
  update public.author_announcements a
     set work_id = p_keep
   where a.id = any (v_updates)
     and public.is_credited(a.author_id, p_keep);
end;
$$;
