-- Give Set You Free (Steven Moore and Luke Richardson) its cover, description and series.
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue on
-- 30 Dec 2026 (through the REST API). Safe to run twice.
--
-- Open Library had the series in the title ("Set You Free : The Liberator") and no
-- cover. This one is Goodreads' for the same ISBN (9798735680727), 313x500, the
-- largest found; 'manual' keeps the cover backfill off it. The description is
-- written for Booksyde (not the publisher's blurb). The rest of the series (Set Him
-- Free, Set Them Free, Set Me Free) isn't in the catalogue yet.

begin;

insert into public.series (name)
select 'The Liberator' where not exists (select 1 from public.series where name = 'The Liberator');

insert into public.series_works (series_id, work_id, position)
select s.id, '306f9f41-9030-495a-a290-a1f0d8e04c11', 1 from public.series s where s.name = 'The Liberator'
on conflict (series_id, work_id) do update set position = excluded.position;

update public.works
   set title = 'Set You Free', cover_source = 'manual',
       cover_url = 'https://m.media-amazon.com/images/S/compressed.photo.goodreads.com/books/1677887121i/70968016.jpg',
       description = 'Kayla Stone comes home to Sydney hoping to leave the violence of the past few months behind her. She is barely off the plane when her own past catches up with her.' || E'\n\n' ||
         'Then she uncovers a ring trafficking children beneath the city’s bright surface, run by a man known only as Father. Walking away is not an option.' || E'\n\n' ||
         'The first Liberator thriller, written by Steven Moore and Luke Richardson.'
 where id = '306f9f41-9030-495a-a290-a1f0d8e04c11';

commit;
