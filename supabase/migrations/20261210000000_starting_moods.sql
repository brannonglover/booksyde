-- Starting moods: a first guess at how each book feels, read from its
-- description, so browsing by mood works before readers have voted.
--
-- A starting mood is a work_tags row with seeded = true. It counts as one
-- vote until three different readers have voted on that book's moods; from
-- then on the book's moods come from readers alone (the row stays, flagged,
-- but only readers' votes count). See lib/mood-seeding.ts for how they're
-- picked.

alter table public.work_tags
  add column seeded boolean not null default false;

comment on column public.work_tags.seeded is
  'A starting mood read from the description, not a reader''s vote. Counts as one vote until mood_seed_retire_at() readers have voted on the book''s moods.';

-- When the mood job last looked at a book (whether or not it found any
-- moods), so each book is read once and new books are picked up.
alter table public.works
  add column moods_checked_at timestamptz;

-- How many different readers it takes for a book's moods to come from
-- readers alone.
create function public.mood_seed_retire_at()
returns integer
language sql
immutable
as $$ select 3 $$;

-- work_tags.votes from tag_votes, plus one for a starting mood that hasn't
-- stepped aside yet. A vote can tip a book past the threshold, so the book's
-- other starting moods are recounted too.
create or replace function public.refresh_work_tag_votes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_work_id uuid := coalesce(new.work_id, old.work_id);
  v_tag_id  uuid := coalesce(new.tag_id, old.tag_id);
  v_votes   integer;
  v_seed    integer;
begin
  select count(*) into v_votes
    from public.tag_votes tv
   where tv.work_id = v_work_id and tv.tag_id = v_tag_id;

  select case when count(distinct tv.user_id) < public.mood_seed_retire_at() then 1 else 0 end
    into v_seed
    from public.tag_votes tv
    join public.tags t on t.id = tv.tag_id
   where tv.work_id = v_work_id and t.kind = 'mood';

  insert into public.work_tags (work_id, tag_id, votes)
  values (v_work_id, v_tag_id, v_votes)
  on conflict (work_id, tag_id) do update
    set votes = excluded.votes + case when public.work_tags.seeded then v_seed else 0 end;

  update public.work_tags wt
     set votes = v_seed + (select count(*) from public.tag_votes tv where tv.work_id = wt.work_id and tv.tag_id = wt.tag_id)
   where wt.work_id = v_work_id and wt.seeded and wt.tag_id <> v_tag_id;

  return null;
end;
$$;

-- Books still waiting for the mood job, best-known first.
create index works_moods_unchecked_idx on public.works (shelved_count desc) where moods_checked_at is null;
