-- A sharp cover for A Lion Among Men (Gregory Maguire, 2008).
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue
-- on 1 Jan 2027 (through the REST API). Safe to run twice.
--
-- Google Books only had a 300×466 thumbnail of the UK paperback. This is the
-- original US hardcover (ISBN 9780060548926), 1316×2000, in the same framed
-- design as the covers we show for Wicked and Out of Oz. 'manual' keeps the
-- cover backfill from replacing it.

update public.works
   set cover_url = 'https://m.media-amazon.com/images/P/0060548924.01._SCRM_SL2000_.jpg',
       cover_source = 'manual'
 where id = 'd8d1efac-c957-4d20-b715-f5ea8b962acd';
