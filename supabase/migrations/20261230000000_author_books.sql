-- Author Studio, part two: authors' books, and what their followers hear about.
--
-- - works.release_date / release_confirmed: when a book comes out, and whether
--   that's settled or only expected. "Upcoming" is a date still ahead.
-- - author_book_links: where an author says to buy or preorder a book. Theirs
--   to edit; shown as "From the author", apart from our own shop links.
-- - catalog_requests: books to add and corrections. The catalogue is shared, so
--   a librarian or admin decides (review_catalog_request).
-- - Following an author now counts like shelving them: the daily job looks up
--   their new books and news_feed() shows them.
-- - author_views_daily, work_buy_clicks_daily: plain daily totals, with nothing
--   about who, so Author Studio has history to show later.
-- - Authors can't rate or review their own books.

-- -----------------------------------------------------------------------------
-- When a book comes out
-- -----------------------------------------------------------------------------
alter table public.works
  add column release_date date,
  add column release_confirmed boolean not null default false;

create index works_release_date_idx on public.works (release_date) where release_date is not null;

-- Books we already hold that aren't out yet, from their first edition's date.
update public.works w
   set release_date = e.first_out
  from (select work_id, min(published_date) as first_out from public.editions group by work_id) e
 where e.work_id = w.id
   and e.first_out > current_date
   and coalesce(w.first_published_year, 9999) >= extract(year from current_date);

-- -----------------------------------------------------------------------------
-- Where the author says to buy it
-- -----------------------------------------------------------------------------
-- [{"label": "Signed copies", "url": "https://…"}], five at most, https only.
create function public.valid_book_links(links jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(links) <> 'array' then false
    when jsonb_array_length(links) > 5 then false
    else not exists (
      select 1 from jsonb_array_elements(links) l
       where jsonb_typeof(l) <> 'object'
          or coalesce(char_length(btrim(l ->> 'label')), 0) not between 1 and 40
          or char_length(l ->> 'url') > 500
          or coalesce(l ->> 'url', '') !~ '^https://[^\s<>"]{3,}$'
    )
  end;
$$;

-- Hangs off the author's page, so it goes when the page is cleared (a new owner,
-- a deleted account) and moves when the author is merged.
create table public.author_book_links (
  author_id  uuid not null references public.author_profiles (author_id) on delete cascade on update cascade,
  work_id    uuid not null references public.works (id) on delete cascade,
  links      jsonb not null default '[]'::jsonb check (public.valid_book_links(links)),
  updated_at timestamptz not null default now(),
  primary key (author_id, work_id)
);
create index author_book_links_work_idx on public.author_book_links (work_id);

create trigger author_book_links_updated_at before update on public.author_book_links
  for each row execute function public.set_updated_at();

create function public.is_credited(p_author uuid, p_work uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from public.work_contributors wc
                  where wc.author_id = p_author and wc.work_id = p_work and wc.role = 'author');
$$;

alter table public.author_book_links enable row level security;
create policy "Verified authors' links are public" on public.author_book_links
  for select using (exists (select 1 from public.authors a where a.id = author_id and a.is_verified));
create policy "Authors add links to their books" on public.author_book_links
  for insert to authenticated
  with check (public.is_author_manager(author_id) and public.is_credited(author_id, work_id));
create policy "Authors edit links to their books" on public.author_book_links
  for update to authenticated
  using (public.is_author_manager(author_id))
  with check (public.is_author_manager(author_id) and public.is_credited(author_id, work_id));
revoke all on public.author_book_links from anon, authenticated;
grant select on public.author_book_links to anon, authenticated;
grant insert (author_id, work_id, links), update (author_id, work_id, links) on public.author_book_links to authenticated;

-- -----------------------------------------------------------------------------
-- Books to add, and corrections
-- -----------------------------------------------------------------------------
create type public.catalog_request_kind as enum ('new_book', 'correction');
create type public.catalog_request_status as enum ('pending', 'approved', 'rejected', 'withdrawn');

create table public.catalog_requests (
  id                uuid primary key default gen_random_uuid(),
  kind              public.catalog_request_kind not null,
  author_id         uuid not null references public.authors (id) on delete cascade,
  user_id           uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- The book to correct; for a new book, the one it became.
  work_id           uuid references public.works (id) on delete cascade,
  -- What it should say. In a correction, null leaves that part as it is.
  title             text check (char_length(btrim(title)) between 1 and 300),
  subtitle          text check (char_length(subtitle) between 1 and 300),
  description       text check (char_length(description) between 1 and 5000),
  release_date      date check (release_date between '1400-01-01' and '2100-01-01'),
  release_confirmed boolean not null default false,
  isbn_13           text check (isbn_13 ~ '^97[89][0-9]{10}$'),
  series_name       text check (char_length(btrim(series_name)) between 1 and 200),
  series_position   numeric(5, 2) check (series_position >= 0),
  -- In the author-media bucket until it's approved.
  cover_path        text check (cover_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]+\.(jpg|png|webp)$'),
  links             jsonb not null default '[]'::jsonb check (public.valid_book_links(links)),
  note              text check (char_length(note) <= 2000),
  status            public.catalog_request_status not null default 'pending',
  reviewer_message  text check (char_length(reviewer_message) <= 2000),
  created_at        timestamptz not null default now(),
  decided_at        timestamptz,
  check (kind = 'correction' or title is not null),
  check (series_position is null or series_name is not null),
  check (kind = 'new_book' or status <> 'pending' or
         coalesce(title, subtitle, description, isbn_13, series_name, cover_path, nullif(btrim(note), '')) is not null
         or release_date is not null)
);
create unique index catalog_requests_one_open_book on public.catalog_requests (author_id, lower(btrim(title)))
  where status = 'pending' and kind = 'new_book';
create unique index catalog_requests_one_open_correction on public.catalog_requests (author_id, work_id)
  where status = 'pending' and kind = 'correction';
create index catalog_requests_queue_idx on public.catalog_requests (status, created_at);
create index catalog_requests_user_idx on public.catalog_requests (user_id, created_at desc);
create index catalog_requests_work_idx on public.catalog_requests (work_id);

create function public.limit_catalog_requests()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.catalog_requests r where r.user_id = new.user_id and r.status = 'pending') >= 20 then
    raise exception 'too_many_requests';
  end if;
  return new;
end;
$$;
create trigger catalog_requests_limit before insert on public.catalog_requests
  for each row execute function public.limit_catalog_requests();

alter table public.catalog_requests enable row level security;
create policy "See your own requests" on public.catalog_requests
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_librarian()));
create policy "Authors ask about their own books" on public.catalog_requests
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.is_author_manager(author_id)
    and case kind when 'new_book' then work_id is null else public.is_credited(author_id, work_id) end
    and (cover_path is null or split_part(cover_path, '/', 1) = author_id::text)
  );
create policy "Withdraw your own request" on public.catalog_requests
  for update to authenticated
  using (user_id = (select auth.uid()) and status = 'pending')
  with check (user_id = (select auth.uid()) and status = 'withdrawn');
revoke all on public.catalog_requests from anon, authenticated;
grant select on public.catalog_requests to authenticated;
grant insert (kind, author_id, work_id, title, subtitle, description, release_date, release_confirmed, isbn_13,
              series_name, series_position, cover_path, links, note) on public.catalog_requests to authenticated;
grant update (status) on public.catalog_requests to authenticated;

-- Whoever stops managing an author takes their open requests with them.
create function public.withdraw_catalog_requests()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.catalog_requests r
     set status = 'withdrawn', decided_at = now()
   where r.author_id = old.author_id and r.user_id = old.user_id and r.status = 'pending';
  return null;
end;
$$;
create trigger author_managers_withdraw_requests after delete on public.author_managers
  for each row execute function public.withdraw_catalog_requests();

/*
 * A librarian's or admin's decision: 'approve' or 'reject'. Returns the book.
 *
 * p_work: for a new book we turn out to hold already. It gains the author's
 * credit and only the details it lacks; nothing on it is replaced.
 * p_cover: where the approved cover now lives (see the catalog-covers bucket).
 */
create function public.review_catalog_request(
  p_request uuid,
  p_decision text,
  p_message text default null,
  p_work uuid default null,
  p_cover text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.catalog_requests;
  v_message text := nullif(btrim(p_message), '');
  v_work uuid;
  v_fill boolean := false;
  v_isbn_work uuid;
  v_series uuid;
begin
  if not public.is_librarian() then
    raise exception 'librarians_only' using errcode = '42501';
  end if;
  select * into r from public.catalog_requests c where c.id = p_request for update;
  if not found or r.status <> 'pending' then
    raise exception 'not_open';
  end if;

  if p_decision = 'reject' then
    if v_message is null then
      raise exception 'message_needed';
    end if;
    update public.catalog_requests c
       set status = 'rejected', reviewer_message = v_message, decided_at = now()
     where c.id = p_request;
    insert into public.admin_log (actor_id, action, author_id, detail)
    values (auth.uid(), 'book_request_rejected', r.author_id,
            jsonb_build_object('request_id', p_request, 'kind', r.kind, 'message', v_message));
    return r.work_id;
  elsif p_decision is distinct from 'approve' then
    raise exception 'unknown_decision';
  end if;

  if r.isbn_13 is not null then
    select e.work_id into v_isbn_work from public.editions e where e.isbn_13 = r.isbn_13;
  end if;

  if r.kind = 'correction' then
    v_work := r.work_id;
  elsif p_work is not null then
    v_work := p_work;
    v_fill := true;
    perform 1 from public.works w where w.id = v_work;
    if not found then
      raise exception 'no_such_book';
    end if;
  end if;
  -- One ISBN is one book: on another book, either this is that book or the number is wrong.
  if v_isbn_work is not null and v_isbn_work is distinct from v_work then
    raise exception 'isbn_taken';
  end if;

  if v_work is null then
    insert into public.works (title, subtitle, description, first_published_year, release_date, release_confirmed, cover_url, cover_source)
    values (btrim(r.title), r.subtitle, r.description, extract(year from r.release_date), r.release_date,
            r.release_confirmed and r.release_date is not null, p_cover, case when p_cover is not null then 'manual'::public.cover_source end)
    returning id into v_work;
  elsif v_fill then
    update public.works w
       set subtitle             = coalesce(w.subtitle, r.subtitle),
           description          = coalesce(w.description, r.description),
           release_confirmed    = case when w.release_date is null and r.release_date is not null then r.release_confirmed else w.release_confirmed end,
           release_date         = coalesce(w.release_date, r.release_date),
           first_published_year = coalesce(w.first_published_year, extract(year from r.release_date)),
           cover_source         = case when w.cover_url is null and p_cover is not null then 'manual'::public.cover_source else w.cover_source end,
           cover_url            = coalesce(w.cover_url, p_cover)
     where w.id = v_work;
  else
    update public.works w
       set title                = coalesce(btrim(r.title), w.title),
           subtitle             = coalesce(r.subtitle, w.subtitle),
           description          = coalesce(r.description, w.description),
           first_published_year = coalesce(extract(year from r.release_date), w.first_published_year),
           release_confirmed    = case when r.release_date is not null then r.release_confirmed else w.release_confirmed end,
           release_date         = coalesce(r.release_date, w.release_date),
           cover_source         = case when p_cover is not null then 'manual'::public.cover_source else w.cover_source end,
           cover_color          = case when p_cover is not null then null else w.cover_color end,
           cover_url            = coalesce(p_cover, w.cover_url)
     where w.id = v_work;
  end if;

  if r.kind = 'new_book' then
    insert into public.work_contributors (work_id, author_id, role, position)
    select v_work, r.author_id, 'author', coalesce(max(wc.position) + 1, 0)
      from public.work_contributors wc where wc.work_id = v_work and wc.role = 'author'
    on conflict do nothing;
  end if;

  if r.isbn_13 is not null and v_isbn_work is null then
    insert into public.editions (work_id, isbn_13, published_date) values (v_work, r.isbn_13, r.release_date);
  end if;

  if r.series_name is not null and not (v_fill and exists (select 1 from public.series_works sw where sw.work_id = v_work)) then
    -- A series of that name with this author in it; two authors can both have a "Winter" series.
    select s.id into v_series
      from public.series s
     where lower(s.name) = lower(btrim(r.series_name))
       and exists (select 1 from public.series_works sw
                     join public.work_contributors wc on wc.work_id = sw.work_id
                    where sw.series_id = s.id and wc.author_id = r.author_id)
     limit 1;
    if v_series is null then
      insert into public.series (name) values (btrim(r.series_name)) returning id into v_series;
    end if;
    delete from public.series_works sw where sw.work_id = v_work and sw.series_id <> v_series;
    insert into public.series_works (series_id, work_id, position) values (v_series, v_work, r.series_position)
    on conflict (series_id, work_id) do update set position = coalesce(excluded.position, public.series_works.position);
  end if;

  if jsonb_array_length(r.links) > 0 then
    insert into public.author_book_links (author_id, work_id, links)
    select m.author_id, v_work, r.links
      from public.author_managers m
      join public.author_profiles p on p.author_id = m.author_id
     where m.author_id = r.author_id and m.user_id = r.user_id
    on conflict do nothing;
  end if;

  update public.catalog_requests c
     set status = 'approved', work_id = v_work, reviewer_message = v_message, decided_at = now()
   where c.id = p_request;
  insert into public.admin_log (actor_id, action, author_id, detail)
  values (auth.uid(), 'book_request_approved', r.author_id,
          jsonb_strip_nulls(jsonb_build_object('request_id', p_request, 'kind', r.kind, 'work_id', v_work, 'message', v_message)));
  return v_work;
end;
$$;

revoke execute on function public.review_catalog_request(uuid, text, text, uuid, text) from public, anon;
grant execute on function public.review_catalog_request(uuid, text, text, uuid, text) to authenticated;

-- Approved covers. Not in the author's own folder, which is emptied when their
-- page changes hands or their account goes: the book keeps its cover.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalog-covers', 'catalog-covers', true, 4194304, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
create policy "Librarians add catalogue covers" on storage.objects for insert to authenticated
  with check (bucket_id = 'catalog-covers' and (select public.is_librarian()));

-- -----------------------------------------------------------------------------
-- Authors don't review themselves
-- -----------------------------------------------------------------------------
create function public.no_reviewing_your_own_book()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.author_managers m
      join public.work_contributors wc on wc.author_id = m.author_id and wc.role = 'author'
     where m.user_id = new.user_id and wc.work_id = new.work_id
  ) then
    return new;
  end if;
  -- An imported history still brings the book; only its rating is left behind.
  if public.is_importing() then
    return null;
  end if;
  raise exception 'own_book' using errcode = '42501';
end;
$$;
create trigger reviews_not_your_own_book before insert or update of rating, body on public.reviews
  for each row execute function public.no_reviewing_your_own_book();

-- -----------------------------------------------------------------------------
-- Following counts
-- -----------------------------------------------------------------------------
-- As in 20261130000000_news.sql, and authors readers follow without shelving.
create or replace function public.watched_authors(max_results integer default 40)
returns table (author_id uuid, name text, open_library_id text, readers integer)
language sql
stable
security definer
set search_path = ''
as $$
  with interest as (
    select wc.author_id, ub.user_id
      from public.user_books ub
      join public.work_contributors wc on wc.work_id = ub.work_id and wc.role = 'author'
    union
    select af.author_id, af.user_id from public.author_follows af
  )
  select a.id, a.name, a.open_library_id, count(*)::integer
    from interest i
    join public.authors a on a.id = i.author_id
   group by a.id
   order by a.releases_checked_at nulls first, count(*) desc, a.name
   limit least(greatest(max_results, 1), 200);
$$;

-- As in 20261205000000_news_feed_book.sql, except that a story is also the
-- reader's when they follow its author (or any author of its book), and
-- `followed` says so. A new column means dropping and making it again.
drop function public.news_feed(integer);

create function public.news_feed(max_results integer default 12)
returns table (
  id uuid,
  kind public.news_kind,
  headline text,
  label text,
  title text,
  author_name text,
  work_id uuid,
  author_id uuid,
  cover_url text,
  cover_color text,
  source text,
  url text,
  happens_at timestamptz,
  published_at timestamptz,
  for_you boolean,
  shelf_status public.reading_status,
  book_id uuid,
  followed boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with mine as (
    select ub.work_id, ub.status, wc.author_id, lower(btrim(w.title)) as title_key
      from public.user_books ub
      join public.works w on w.id = ub.work_id
      left join public.work_contributors wc on wc.work_id = ub.work_id and wc.role = 'author'
     where ub.user_id = (select auth.uid())
  ),
  follows as (
    select af.author_id from public.author_follows af where af.user_id = (select auth.uid())
  ),
  current_items as (
    select n.*,
           (n.author_id in (select f.author_id from follows f)
            or exists (select 1 from public.work_contributors wc
                        where wc.work_id = n.work_id and wc.role = 'author'
                          and wc.author_id in (select f.author_id from follows f))) is true as followed
      from public.news_items n
     where n.expires_at is null or n.expires_at > now()
  ),
  scored as (
    select n.*,
           (n.followed
            or exists (select 1 from mine m where m.work_id = n.work_id)
            or exists (select 1 from mine m where m.author_id = n.author_id)) as for_you,
           coalesce(
             (select m.status from mine m where m.work_id = n.work_id limit 1),
             (select m.status from mine m
               where n.work_id is null
                 and m.author_id = n.author_id
                 and m.title_key = lower(btrim(n.title))
               limit 1)
           ) as shelf_status,
           -- Which stream a story takes turns within: its bestseller list, else its kind.
           coalesce(n.data ->> 'list', n.kind::text) as stream
      from current_items n
  ),
  visible as (
    select s.*,
           row_number() over (
             partition by s.for_you, s.stream
             order by s.published_at::date desc, s.weight desc, (s.data ->> 'rank')::integer nulls last, s.published_at desc, s.id
           ) as turn
      from scored s
     -- Releases and headlines exist only because someone reads or follows that author: theirs alone.
     where s.kind not in ('release', 'article') or s.for_you
  ),
  -- Each half in order: first story of every stream, then the second of every stream, and so on.
  laned as (
    select v.*,
           row_number() over (
             partition by v.for_you
             order by v.turn, v.weight desc, (v.data ->> 'rank')::integer nulls last, v.published_at desc, v.id
           ) as place
      from visible v
  )
  select l.id, l.kind, l.headline, l.label, coalesce(w.title, l.title), l.author_name, l.work_id, l.author_id,
         coalesce(w.cover_url, l.cover_url), w.cover_color, l.source, l.url, l.happens_at, l.published_at, l.for_you,
         l.shelf_status,
         -- The book the card's cover opens: the story's own, or (for a headline) the author's book on its cover.
         coalesce(l.work_id, (l.data ->> 'book_id')::uuid),
         l.followed
    from laned l
    left join public.works w on w.id = l.work_id
   -- The reader's own stories take the odd places, everything else the even ones;
   -- when one half runs out, the other carries on.
   order by (l.place * 2 - case when l.for_you then 1 else 0 end), l.id
   limit least(greatest(max_results, 1), 50);
$$;

revoke execute on function public.news_feed(integer) from public;
grant execute on function public.news_feed(integer) to anon, authenticated;

/* Books still to come from the authors the caller follows, soonest first; each book once. */
create function public.followed_upcoming(max_results integer default 24)
returns table (
  id uuid,
  title text,
  cover_url text,
  cover_color text,
  release_date date,
  release_confirmed boolean,
  author_id uuid,
  author_name text
)
language sql
stable
set search_path = ''
as $$
  select b.* from (
    select distinct on (w.id) w.id, w.title, w.cover_url, w.cover_color, w.release_date, w.release_confirmed, a.id as author_id, a.name
      from public.author_follows af
      join public.work_contributors wc on wc.author_id = af.author_id and wc.role = 'author'
      join public.works w on w.id = wc.work_id and w.release_date > current_date
      join public.authors a on a.id = af.author_id
     where af.user_id = (select auth.uid())
     order by w.id, wc.position
  ) b
  order by b.release_date, b.title
  limit least(greatest(max_results, 1), 100);
$$;
revoke execute on function public.followed_upcoming(integer) from public, anon;
grant execute on function public.followed_upcoming(integer) to authenticated;

-- -----------------------------------------------------------------------------
-- Daily totals. Nothing reads these yet but us.
-- -----------------------------------------------------------------------------
create table public.author_views_daily (
  author_id uuid not null references public.authors (id) on delete cascade,
  day       date not null default current_date,
  views     integer not null default 1,
  primary key (author_id, day)
);
create table public.work_buy_clicks_daily (
  work_id uuid not null references public.works (id) on delete cascade,
  day     date not null default current_date,
  clicks  integer not null default 1,
  primary key (work_id, day)
);
alter table public.author_views_daily enable row level security;
alter table public.work_buy_clicks_daily enable row level security;
revoke all on public.author_views_daily, public.work_buy_clicks_daily from anon, authenticated;

create function public.count_author_view(p_author uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.author_views_daily as d (author_id)
  select a.id from public.authors a
   -- Authors looking at their own page aren't readers.
   where a.id = p_author and not public.is_author_manager(a.id)
  on conflict (author_id, day) do update set views = d.views + 1;
$$;

create function public.count_buy_click(p_work uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.work_buy_clicks_daily as d (work_id)
  select w.id from public.works w where w.id = p_work
  on conflict (work_id, day) do update set clicks = d.clicks + 1;
$$;

revoke execute on function public.count_author_view(uuid), public.count_buy_click(uuid) from public;
grant execute on function public.count_author_view(uuid), public.count_buy_click(uuid) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Merging duplicates keeps all of this
-- -----------------------------------------------------------------------------
-- Store links follow the author's page by themselves (on update cascade).
alter function public.merge_authors(uuid, uuid) rename to merge_authors_rows;

create function public.merge_authors(p_keep uuid, p_dupe uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  -- First, so losing the duplicate's manager row doesn't withdraw them.
  update public.catalog_requests set author_id = p_keep where author_id = p_dupe;
  insert into public.author_views_daily as k (author_id, day, views)
  select p_keep, d.day, d.views from public.author_views_daily d where d.author_id = p_dupe
  on conflict (author_id, day) do update set views = k.views + excluded.views;
  perform public.merge_authors_rows(p_keep, p_dupe);
end;
$$;
revoke execute on function public.merge_authors(uuid, uuid) from public, anon, authenticated;
grant execute on function public.merge_authors(uuid, uuid) to service_role;

create or replace function public.merge_works(p_keep uuid, p_dupe uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_featured_by uuid[] := array(select p.author_id from public.author_profiles p where p.featured_work_id = p_dupe);
  v_dupe public.works;
begin
  select * into v_dupe from public.works w where w.id = p_dupe;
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

  perform public.merge_works_rows(p_keep, p_dupe);

  update public.works w
     set release_date = v_dupe.release_date, release_confirmed = v_dupe.release_confirmed
   where w.id = p_keep and w.release_date is null and v_dupe.release_date is not null;
  update public.author_profiles p
     set featured_work_id = p_keep
   where p.author_id = any (v_featured_by)
     and exists (select 1 from public.work_contributors wc
                  where wc.work_id = p_keep and wc.author_id = p.author_id and wc.role = 'author');
end;
$$;
