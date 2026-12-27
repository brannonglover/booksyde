-- A sharp cover for A Noble Masquerade (Kristi Ann Hunter, 2015).
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue
-- on 27 Dec 2026 (through the REST API). Safe to run twice.
--
-- Google Books only has a 300×464 thumbnail for the print edition, which
-- looked blurry. This is the publisher's art from the e-book edition (ISBN
-- 9781441228857), 776×1200. 'manual' keeps the cover backfill from replacing it.

update public.works
   set cover_url = 'https://books.google.com/books/content?id=if4qCgAAQBAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api&fife=w800-h1200',
       cover_source = 'manual'
 where id = '3edf22ce-a823-41bf-b37e-4e0b353a0250';
