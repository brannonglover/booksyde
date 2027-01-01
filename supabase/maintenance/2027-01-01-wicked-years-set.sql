-- Matching covers and clean titles for The Wicked Years (Gregory Maguire).
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue
-- on 1 Jan 2027 (through the REST API). Safe to run twice.
--
-- Son of a Witch and Out of Oz only had 300px-wide Google Books thumbnails.
-- These are the US editions in the same framed design as Wicked and
-- A Lion Among Men (see 2027-01-01-a-lion-among-men-cover.sql):
--   Son of a Witch, paperback, ISBN 9780060747220, 1324×2000
--   Out of Oz, hardcover, ISBN 9780060548940, 1333×2000
-- 'manual' keeps the cover backfill from replacing them. Books 3 and 4 also
-- carried the series name in their titles, which the page already shows.

update public.works
   set cover_url = 'https://m.media-amazon.com/images/P/0060747226.01._SCRM_SL2000_.jpg',
       cover_source = 'manual'
 where id = '8023f7d7-15f1-4b28-9519-227d80f0a24b';

update public.works
   set title = 'A Lion Among Men'
 where id = 'd8d1efac-c957-4d20-b715-f5ea8b962acd';

update public.works
   set title = 'Out of Oz',
       cover_url = 'https://m.media-amazon.com/images/P/0060548940.01._SCRM_SL2000_.jpg',
       cover_source = 'manual'
 where id = 'd2368796-0d83-43f0-831d-67b8f1a62c1c';
