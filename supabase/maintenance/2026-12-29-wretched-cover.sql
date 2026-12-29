-- A sharp cover for Wretched (Emily McIntire, 2022).
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue
-- on 29 Dec 2026 (through the REST API). Safe to run twice.
--
-- Google Books only had a 300×464 thumbnail. This is the same design from the
-- Sourcebooks edition (ISBN 9781728278360), 970×1500. 'manual' keeps the cover
-- backfill from replacing it.

update public.works
   set cover_url = 'https://m.media-amazon.com/images/P/1728278368.01._SCRM_SL2000_.jpg',
       cover_source = 'manual'
 where id = 'c776e6da-536b-4e1d-a83f-fd9245efe267';
