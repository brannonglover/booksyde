-- When a search comes up empty here and on Open Library, readers have two more ways in:
--
-- - book_holds: "Place a hold". A reader leaves the title, author and/or ISBN of a
--   book nobody has catalogued yet. A daily job (/api/cron/holds, see
--   apps/web/src/lib/holds.ts) looks again in the catalogue, Open Library and
--   Google Books; when the book turns up it's added, put on the reader's Want
--   to read shelf, and they get an email. Holds nobody can fill lapse after
--   90 days.
-- - tip_asks: "Tip of my tongue". A reader describes a book they can't name and
--   Claude suggests likely ones (apps/web/src/lib/tip-of-tongue.ts). Each ask is
--   logged, to keep a daily cap per reader and to show what people look for.

create table public.book_holds (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  title           text not null check (char_length(title) between 1 and 300),
  author          text check (char_length(author) <= 200),
  isbn13          text check (isbn13 ~ '^[0-9]{13}$'),
  created_at      timestamptz not null default now(),
  -- When the job last looked, and how many times it has.
  checked_at      timestamptz,
  checks          integer not null default 0,
  -- Set when the book turned up.
  work_id         uuid references public.works (id) on delete set null,
  filled_at       timestamptz,
  -- Set when the "it came in" email went out (claimed before sending, handed back on failure).
  notified_at     timestamptz,
  -- Set when the hold ran out without the book turning up.
  lapsed_at       timestamptz,
  -- Title matching needs an author; an ISBN alone is exact.
  constraint book_holds_author_or_isbn check (author is not null or isbn13 is not null)
);

create index book_holds_user_idx on public.book_holds (user_id, created_at desc);
-- The job's queue: open holds, least recently checked first.
create index book_holds_open_idx on public.book_holds (checked_at nulls first)
  where filled_at is null and lapsed_at is null;

alter table public.book_holds enable row level security;

create policy "View own holds" on public.book_holds
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Place own holds" on public.book_holds
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Cancel own holds" on public.book_holds
  for delete to authenticated using (user_id = (select auth.uid()));

-- Readers place and cancel holds; filling them is the job's.
revoke update on public.book_holds from anon, authenticated;
revoke insert, delete, select on public.book_holds from anon;
grant insert (user_id, title, author, isbn13) on public.book_holds to authenticated;

create table public.tip_asks (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  description text not null check (char_length(description) between 1 and 1000),
  -- How many suggestions came back, and how many of those we could find on Open Library or our shelves.
  suggested   integer not null default 0,
  found       integer not null default 0,
  created_at  timestamptz not null default now()
);

create index tip_asks_user_idx on public.tip_asks (user_id, created_at desc);

-- Written and read only by the server (service role); no reader access.
alter table public.tip_asks enable row level security;
revoke all on public.tip_asks from anon, authenticated;
