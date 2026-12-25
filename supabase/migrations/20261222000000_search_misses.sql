-- "We found your book": when a signed-in reader's search comes up empty, keep
-- it, so that once the book is in the catalogue we can write to them, once.
-- Nothing goes out by itself: `npm run found` (apps/web/scripts/found-books.mts)
-- lists the searches that would find something now, and each email is sent by hand.
--
-- Unlike a hold (book_holds) the reader fills in nothing. Signed-out searches
-- aren't kept: there's nobody to write to.

create table public.search_misses (
  -- A short number, to name one on the command line.
  id            bigint generated always as identity primary key,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  -- What they typed: lower case, single spaces.
  query         text not null check (char_length(query) between 3 and 200),
  times         integer not null default 1,
  first_at      timestamptz not null default now(),
  last_at       timestamptz not null default now(),
  -- Set when we wrote to them, and about which book.
  work_id       uuid references public.works (id) on delete set null,
  notified_at   timestamptz,
  -- Set when it isn't a book we could ever find ("asdf", a question).
  dismissed_at  timestamptz,
  unique (user_id, query)
);

create index search_misses_open_idx on public.search_misses (last_at desc)
  where notified_at is null and dismissed_at is null;
-- One email per reader per book, however many ways they searched for it.
create unique index search_misses_one_email_idx on public.search_misses (user_id, work_id)
  where notified_at is not null;

-- Written through log_search_miss() and read by the server only.
alter table public.search_misses enable row level security;
revoke all on public.search_misses from anon, authenticated;

-- Keeps an empty search for the signed-in caller. The website and the app call
-- it once the reader stops typing.
create function public.log_search_miss(q text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_query text := lower(btrim(regexp_replace(coalesce(q, ''), '\s+', ' ', 'g')));
begin
  if v_user is null or char_length(v_query) not between 3 and 200 then
    return;
  end if;

  -- "the sky", then "the sky club": a pause mid-title, not two searches.
  delete from public.search_misses m
   where m.user_id = v_user
     and m.notified_at is null
     and m.dismissed_at is null
     and m.last_at > now() - interval '10 minutes'
     and m.query <> v_query
     and starts_with(v_query, m.query);

  -- Plenty for a person, not for a script.
  if (select count(*) from public.search_misses m
       where m.user_id = v_user and m.first_at > now() - interval '1 day') >= 50 then
    return;
  end if;

  insert into public.search_misses as m (user_id, query)
  values (v_user, v_query)
  on conflict (user_id, query) do update
    set times = m.times + 1, last_at = now();
end;
$$;

revoke execute on function public.log_search_miss(text) from public, anon;
grant execute on function public.log_search_miss(text) to authenticated;
