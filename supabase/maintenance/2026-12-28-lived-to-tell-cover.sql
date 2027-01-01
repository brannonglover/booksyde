-- A cover for Lived to Tell (David Churchill, 2025).
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue
-- on 28 Dec 2026 (through the REST API). Safe to run twice.
--
-- The book is self-published: Google Books only has its "image not available"
-- placeholder and Open Library has nothing. This is the cover on Goodreads,
-- 334×500, found by the book's ISBN (9798308881148). 'manual' keeps the cover
-- backfill from replacing it.

update public.works
   set cover_url = 'https://m.media-amazon.com/images/S/compressed.photo.goodreads.com/books/1747065156i/228055456.jpg',
       cover_source = 'manual'
 where id = '5278fd07-36d9-4367-9ab4-c6f71dbdd6d7'
   and cover_url is null;
