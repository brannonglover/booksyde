-- Complete Kemma MarShall's Hymns of Blue Hollow series, with matching covers.
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue
-- on 30 Dec 2026 (through the REST API). Safe to run twice.
--
-- The series (13993cfb) held only book 1. Books 2–5 were imported through
-- importOpenLibraryWork first; Open Library has no series on the edition it
-- chose for Held in the Rising Smoke, so that one is filed here. ("The Lost
-- Pages" on books 2–5 is a tagline, not another book.)
--
-- There are two cover designs, photos and the 2026 editions' blue mountains.
-- These are the mountain set, about 1000×1600: the full-size files, as Open
-- Library's -L size is only 500px tall. 'manual' keeps the cover backfill from
-- mixing the designs.

begin;

update public.works w
   set cover_url = v.cover_url, cover_source = 'manual'
  from (values
    ('OL46030582W', 'https://covers.openlibrary.org/b/id/15260215.jpg'), -- Hymns of Blue Hollow
    ('OL46030598W', 'https://covers.openlibrary.org/b/id/15260214.jpg'), -- Where the River Settles
    ('OL44586022W', 'https://covers.openlibrary.org/b/id/15260216.jpg'), -- Held in the Rising Smoke
    ('OL46030605W', 'https://covers.openlibrary.org/b/id/15260211.jpg'), -- Forged by Wind and Song
    ('OL46030609W', 'https://covers.openlibrary.org/b/id/15260212.jpg')  -- Lost Beneath a Stone and Sky
  ) as v (olid, cover_url)
 where w.open_library_id = v.olid;

insert into public.series_works (series_id, work_id, position)
select '13993cfb-b418-4922-a381-ad2ef49a3ab2', w.id, p.position
  from (values ('OL46030582W', 1), ('OL46030598W', 2), ('OL44586022W', 3),
               ('OL46030605W', 4), ('OL46030609W', 5)) as p (olid, position)
  join public.works w on w.open_library_id = p.olid
on conflict (series_id, work_id) do update set position = excluded.position;

commit;
