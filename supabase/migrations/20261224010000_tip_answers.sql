-- "Ask the librarian" is now part of search: a search that reads like a
-- description, and that nothing answers to, is put to Claude
-- (apps/web/src/lib/tip-of-tongue.ts). The same words get the same answer, so
-- keep each one and ask only once, whoever types them. Signed-out visitors can
-- see a kept answer; only a signed-in reader can cause a new ask.
--
-- Only a hash of the description is kept here, with no link to who asked.

create table public.tip_answers (
  -- SHA-256 of the description: lower case, no punctuation, single spaces.
  description_hash text primary key check (description_hash ~ '^[0-9a-f]{64}$'),
  -- Claude's guesses. Where each book can be found is looked up afresh every
  -- time, since books keep joining the catalogue.
  guesses          jsonb not null,
  created_at       timestamptz not null default now()
);

-- Written and read only by the server (service role); no reader access.
alter table public.tip_answers enable row level security;
revoke all on public.tip_answers from anon, authenticated;
