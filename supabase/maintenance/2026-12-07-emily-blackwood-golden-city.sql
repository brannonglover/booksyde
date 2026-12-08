-- File Emily Blackwood's Golden City books under their series.
--
-- NOT a migration: run by hand in the hosted project's SQL editor. Safe to
-- run twice; each step skips what is already there.
--
-- A reader searched for the series and found nothing. Open Library holds no
-- series for her books, so the importer never filed Wings So Wicked under one,
-- and Blood So Brutal isn't on Open Library at all (so the Wider Stacks can't
-- add it either). Nor is Crown So Cruel (book 3, published 30 Dec 2025 per
-- Goodreads; audiobook from Podium).
--
-- The series is named "Golden City", as the book listings name it, and not
-- "The Golden City": that name is already J. Kathleen Cheney's series
-- (5009c5c2), and fileInSeries matches series by name, so sharing it would
-- let future imports file books into the wrong one.
--
-- Applied to the hosted catalogue on 7 Dec 2026 (series 29959227,
-- Blood So Brutal dbcb7b27, Crown So Cruel 31425e74).

begin;

-- 1. The series.
insert into public.series (name, description)
select 'Golden City', 'Emily Blackwood’s romantasy series following Huntyr in the city of the last angels and fae.'
 where not exists (select 1 from public.series where name = 'Golden City');

-- 2. Book 2, Blood So Brutal (2024), credited to Emily Blackwood (004469ea).
insert into public.works (title, first_published_year)
select 'Blood So Brutal', 2024
 where not exists (
   select 1 from public.works w
     join public.work_contributors wc on wc.work_id = w.id
    where w.title ilike 'Blood So Brutal' and wc.author_id = '004469ea-0304-4189-a34c-27a86915c25e');

insert into public.work_contributors (work_id, author_id, role, position)
select w.id, '004469ea-0304-4189-a34c-27a86915c25e', 'author', 0
  from public.works w
 where w.title = 'Blood So Brutal'
   and not exists (select 1 from public.work_contributors wc where wc.work_id = w.id);

-- 3. Book 3, Crown So Cruel (2025), likewise.
insert into public.works (title, first_published_year)
select 'Crown So Cruel', 2025
 where not exists (
   select 1 from public.works w
     join public.work_contributors wc on wc.work_id = w.id
    where w.title ilike 'Crown So Cruel' and wc.author_id = '004469ea-0304-4189-a34c-27a86915c25e');

insert into public.work_contributors (work_id, author_id, role, position)
select w.id, '004469ea-0304-4189-a34c-27a86915c25e', 'author', 0
  from public.works w
 where w.title = 'Crown So Cruel'
   and not exists (select 1 from public.work_contributors wc where wc.work_id = w.id);

-- 4. All three into the series: Wings So Wicked (24465c08) #1, Blood So Brutal #2, Crown So Cruel #3.
insert into public.series_works (series_id, work_id, position)
select s.id, w.id, case w.title when 'Wings So Wicked' then 1 when 'Blood So Brutal' then 2 else 3 end
  from public.series s
  join public.works w on w.title in ('Wings So Wicked', 'Blood So Brutal', 'Crown So Cruel')
  join public.work_contributors wc on wc.work_id = w.id
                                  and wc.author_id = '004469ea-0304-4189-a34c-27a86915c25e'
 where s.name = 'Golden City'
on conflict (series_id, work_id) do nothing;

-- 5. Covers for books 2 and 3, from their Goodreads pages (neither is on Open
-- Library, and Google Books was over its daily quota). Hand-picked, so 'manual' keeps the
-- cover backfill from replacing them.
update public.works w
   set cover_url = 'https://m.media-amazon.com/images/S/compressed.photo.goodreads.com/books/1718675404i/204798225.jpg',
       cover_source = 'manual'
 where w.title = 'Blood So Brutal' and w.cover_url is null
   and exists (select 1 from public.work_contributors wc
                where wc.work_id = w.id and wc.author_id = '004469ea-0304-4189-a34c-27a86915c25e');

update public.works w
   set cover_url = 'https://m.media-amazon.com/images/S/compressed.photo.goodreads.com/books/1781974030i/225379892.jpg',
       cover_source = 'manual'
 where w.title = 'Crown So Cruel' and w.cover_url is null
   and exists (select 1 from public.work_contributors wc
                where wc.work_id = w.id and wc.author_id = '004469ea-0304-4189-a34c-27a86915c25e');

-- 6. Descriptions for books 2 and 3, written for Booksyde (not the publisher's blurbs).
update public.works w
   set description = 'The second half of Huntyr and Wolf’s story, picking up after Wings So Wicked.' || E'\n' || '' || E'\n' || 'Huntyr has made it through Moira Seminary and into the Golden City, the gilded home of the last angels and fae. But the city she fought her way into is not the one she was promised. Its shine is gone, and in its place is an archangel with dark designs on the power inside her.' || E'\n' || '' || E'\n' || 'With old loyalties breaking and Wolf’s secrets surfacing, Huntyr has to decide who she is fighting for — and what she is willing to bleed to keep them.'
 where w.title = 'Blood So Brutal' and w.description is null
   and exists (select 1 from public.work_contributors wc
                where wc.work_id = w.id and wc.author_id = '004469ea-0304-4189-a34c-27a86915c25e');

update public.works w
   set description = 'The final Golden City novel turns to two new leads: Rummy, the fae who advises the queen of Scarlata, and Jessiah, a vampyre angel who has spent two years building and commanding a new vampyre army.' || E'\n' || '' || E'\n' || 'When a neighbouring kingdom threatens Scarlata, Jessiah is ready to march. The king and queen, wary of another war so soon, are not. Caught between a reluctant crown and a commander who won’t wait, Rummy finds herself at the centre of a secret that could decide the realm’s fate — and Jessiah’s.' || E'\n' || '' || E'\n' || 'It can be read on its own, though it is richest after Wings So Wicked and Blood So Brutal.'
 where w.title = 'Crown So Cruel' and w.description is null
   and exists (select 1 from public.work_contributors wc
                where wc.work_id = w.id and wc.author_id = '004469ea-0304-4189-a34c-27a86915c25e');

-- Check, then COMMIT (or ROLLBACK).
select s.name, sw.position, w.title
  from public.series s
  join public.series_works sw on sw.series_id = s.id
  join public.works w on w.id = sw.work_id
 where s.name = 'Golden City'
 order by sw.position;

commit;
