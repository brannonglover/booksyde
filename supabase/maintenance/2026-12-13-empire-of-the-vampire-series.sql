-- Complete the Empire of the Vampire series, and fix book 1's year.
--
-- NOT a migration: run by hand in the hosted project's SQL editor. Safe to
-- run twice.
--
-- The Empire of the Vampire series (95e2d23d) held only book 1 (a3f6e1ef,
-- OL24210358W). Empire of the Damned (d607e465, OL37564113W) was in the
-- catalogue but unfiled: Open Library records no series for it. Empire of the
-- Dawn (OL42409614W, Nov 2025) wasn't in the catalogue at all; it was
-- imported through importOpenLibraryWork first (740b134c), then filed here.
-- Book 1 showed 2019 as its first published year; it came out in 2021.
--
-- Left alone: "Wampirze cesarstwo" (cd642056, OL45902627W), the Polish
-- translation of book 1, stays a separate work outside the series.
--
-- Applied to the hosted catalogue on 13 Dec 2026.

begin;

insert into public.series_works (series_id, work_id, position)
select '95e2d23d-54bc-481f-9022-b12cecbb5f6f', w.id, p.position
  from (values ('OL37564113W', 2), ('OL42409614W', 3)) as p (olid, position)
  join public.works w on w.open_library_id = p.olid
on conflict (series_id, work_id) do nothing;

update public.works
   set first_published_year = 2021
 where open_library_id = 'OL24210358W' and first_published_year = 2019;

-- Check, then COMMIT (or ROLLBACK).
select sw.position, w.title, w.first_published_year
  from public.series_works sw
  join public.works w on w.id = sw.work_id
 where sw.series_id = '95e2d23d-54bc-481f-9022-b12cecbb5f6f'
 order by sw.position;

commit;
