-- A sharp cover for Frostborn: The Gray Knight (Jonathan Moeller, 2013).
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue
-- on 31 Dec 2026 (through the REST API). Safe to run twice.
--
-- Google Books only had a 300×450 thumbnail. This is the same design from the
-- paperback (ISBN 9781492101390), 1000×1500. 'manual' keeps the cover
-- backfill from replacing it.

update public.works
   set cover_url = 'https://m.media-amazon.com/images/P/1492101397.01._SCRM_SL2000_.jpg',
       cover_source = 'manual'
 where id = '01f7de98-8e73-423a-b554-b84a801bc321';
