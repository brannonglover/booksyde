-- Give Holiday Gift Ideas (Homemade Christmas) its cover.
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue
-- on 22 Dec 2026 (through the REST API). Safe to run twice.
--
-- The cover picker rejects anything outside 0.55–0.78 wide-to-high, and this
-- gift book really is nearly square (0.88). The scan is right, so it is set by
-- hand; 'manual' keeps the cover backfill off it.
--
-- Its companion, Holiday Card and Letter Ideas (a3be7be1, OL8853022W), is
-- landscape (1.3) and still has no cover: the 2:3 frame would cut its title in
-- half, Open Library's scan is 128x97, and Google's image is the title page.

update public.works
   set cover_url = 'https://covers.openlibrary.org/b/id/869807-L.jpg',
       cover_source = 'manual'
 where id = '05e6be5d-1fe0-4888-be43-9e3ec82a2b16'
   and cover_url is null;
