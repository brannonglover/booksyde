-- "We found your book" as a note on the app's home screen: another way to
-- answer an empty search (see 20261222000000_search_misses.sql), for readers
-- who don't want our emails too. It's quiet: no push, no permission asked.
-- As with the email each one is posted by hand (`npm run found -- --note`),
-- and a search is answered once, by email or by note.

alter table public.search_misses
  -- How we told them, once notified_at is set.
  add column told_by text not null default 'email' check (told_by in ('email', 'note')),
  -- Set when they opened or dismissed the note.
  add column note_closed_at timestamptz;

create index search_misses_notes_idx on public.search_misses (user_id, notified_at desc)
  where told_by = 'note' and notified_at is not null and note_closed_at is null;

-- The signed-in reader's open notes, newest first. A book they've since put on
-- a shelf is no news to them.
create function public.found_book_notes()
returns table (
  id          bigint,
  query       text,
  work_id     uuid,
  title       text,
  author      text,
  cover_url   text,
  cover_color text
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.query, w.id, w.title,
         (select a.name
            from public.work_contributors wc
            join public.authors a on a.id = wc.author_id
           where wc.work_id = w.id and wc.role = 'author'
           order by wc.position
           limit 1),
         w.cover_url, w.cover_color
    from public.search_misses m
    join public.works w on w.id = m.work_id
   where m.user_id = (select auth.uid())
     and m.told_by = 'note'
     and m.notified_at is not null
     and m.note_closed_at is null
     and not exists (
       select 1 from public.user_books ub
        where ub.user_id = m.user_id and ub.work_id = m.work_id)
   order by m.notified_at desc
   limit 5;
$$;

-- Puts one of the caller's own notes away for good.
create function public.close_found_book_note(note_id bigint)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.search_misses m
     set note_closed_at = now()
   where m.id = note_id
     and m.user_id = (select auth.uid())
     and m.told_by = 'note'
     and m.notified_at is not null
     and m.note_closed_at is null;
$$;

revoke execute on function public.found_book_notes() from public, anon;
revoke execute on function public.close_found_book_note(bigint) from public, anon;
grant execute on function public.found_book_notes() to authenticated;
grant execute on function public.close_found_book_note(bigint) to authenticated;
