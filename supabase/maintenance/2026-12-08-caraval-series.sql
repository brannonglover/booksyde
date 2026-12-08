-- Put Legendary back in the Caraval series, and fix Caraval's year.
--
-- NOT a migration: run by hand in the hosted project's SQL editor. Safe to
-- run twice.
--
-- The Caraval series (c88d7a2d) held Caraval #1 and Finale #3, but not
-- Legendary (a5b4c025, OL19748577W): Open Library records no series for it,
-- so the importer never filed it. Caraval (d5912d4e, OL17715454W) also showed
-- 2000 as its first published year; it came out in 2017.
--
-- The novella Spectacular (342ccb1f, OL37830197W) was then imported through
-- /api/books/import, which filed it as Caraval #3.5 itself; its Open Library
-- title "Spectacular:A Caraval Novella" and year 2024 are tidied below (it
-- came out in October 2022).
--
-- Left alone: the "Caraval / Legendary / Finale" box set (8f084d77) stays out
-- of the series.
--
-- Applied to the hosted catalogue on 8 Dec 2026.

begin;

insert into public.series_works (series_id, work_id, position)
select 'c88d7a2d-b795-4577-9b6b-83950e0360bc', w.id, 2
  from public.works w
 where w.open_library_id = 'OL19748577W'
on conflict (series_id, work_id) do nothing;

update public.works
   set first_published_year = 2017
 where open_library_id = 'OL17715454W' and first_published_year = 2000;

update public.works
   set title = 'Spectacular', subtitle = 'A Caraval Novella', first_published_year = 2022
 where open_library_id = 'OL37830197W' and title = 'Spectacular:A Caraval Novella';

-- Check, then COMMIT (or ROLLBACK).
select sw.position, w.title, w.first_published_year
  from public.series_works sw
  join public.works w on w.id = sw.work_id
 where sw.series_id = 'c88d7a2d-b795-4577-9b6b-83950e0360bc'
 order by sw.position;

commit;
