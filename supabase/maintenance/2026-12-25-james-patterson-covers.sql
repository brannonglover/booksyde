-- Real covers for two James Patterson books the news job added.
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue
-- on 25 Dec 2026 (through the REST API). Safe to run twice.
--
-- Google Books' image for 26 Beauties was a "Cover to come" placeholder, and
-- it had none for (The) Mother-Daughter Book Club. 'manual' keeps the cover
-- backfill from bringing the placeholder back.

update public.works set cover_url = 'https://covers.openlibrary.org/b/id/15183082-L.jpg', cover_source = 'manual'
 where open_library_id = 'OL45017077W';
update public.works set cover_url = 'https://covers.openlibrary.org/b/id/15231050-L.jpg', cover_source = 'manual'
 where open_library_id = 'OL45346730W';
