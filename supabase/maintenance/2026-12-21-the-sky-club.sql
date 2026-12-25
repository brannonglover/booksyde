-- Add The Sky Club by Terry Roberts.
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue
-- on 21 Dec 2026 (through the REST API). Safe to run twice; each step skips
-- what is already there.
--
-- A reader couldn't find it. Open Library has no work for it (only cover
-- scans under its ISBNs), so the Wider Stacks can't add it either, and Terry
-- Roberts wasn't in the catalogue at all. He is Open Library's OL230415A (born
-- 1956; A Short Time to Stay Here, That Bright Land), so later imports of his
-- other novels attach to the same author row.
--
-- Keylight Books (Turner), 2022: paperback 9781684428526 (420 pp),
-- hardcover 9781684428533 (432 pp). The cover is Open Library's scan of the
-- hardcover (cover id 13128548); 'manual' keeps the cover backfill off it.

begin;

insert into public.authors (name, open_library_id)
select 'Terry Roberts', 'OL230415A'
 where not exists (select 1 from public.authors where open_library_id = 'OL230415A');

insert into public.works (title, first_published_year, original_language, cover_url, cover_source, description)
select 'The Sky Club', 2022, 'en',
       'https://covers.openlibrary.org/b/id/13128548-L.jpg', 'manual',
       'Asheville, North Carolina, 1929. Jo Salter has always seen the world in numbers. After her mother dies, she leaves Big Pine Valley for the city and a teller’s job at her uncle’s bank, where her gift for figures soon has her noticing things in the ledgers she isn’t meant to.' || E'\n\n' ||
       'Then the market crashes and the bank goes down with it. Out of work and out of a home, Jo finds both at the Sky Club, a speakeasy high on the mountain above town run by the guarded Levi Arrowood. Working alongside him draws her into a world of bootleg liquor, jazz and easy money — and into a partnership, and a romance, that could cost her everything.' || E'\n\n' ||
       'A novel of money and greed in the early Depression, and of a young woman inventing a life for herself. A finalist for the 2023 Thomas Wolfe Memorial Literary Award.'
 where not exists (
   select 1 from public.works w
     join public.work_contributors wc on wc.work_id = w.id
     join public.authors a on a.id = wc.author_id
    where w.title ilike 'The Sky Club' and a.open_library_id = 'OL230415A');

insert into public.work_contributors (work_id, author_id, role, position)
select w.id, a.id, 'author', 0
  from public.works w, public.authors a
 where w.title = 'The Sky Club' and w.cover_url like '%13128548%'
   and a.open_library_id = 'OL230415A'
   and not exists (select 1 from public.work_contributors wc where wc.work_id = w.id);

insert into public.editions (work_id, isbn_13, format, publisher, published_date, page_count, language)
select w.id, e.isbn, e.format::public.edition_format, 'Keylight Books', e.published::date, e.pages, 'en'
  from public.works w
 cross join (values ('9781684428526', 'paperback', '2022-07-19', 420),
                    ('9781684428533', 'hardcover', '2022-07-19', 432)) as e (isbn, format, published, pages)
 where w.title = 'The Sky Club' and w.cover_url like '%13128548%'
   and not exists (select 1 from public.editions x where x.isbn_13 = e.isbn);

-- Check, then COMMIT (or ROLLBACK).
select w.id, w.title, a.name, e.isbn_13, e.format
  from public.works w
  join public.work_contributors wc on wc.work_id = w.id
  join public.authors a on a.id = wc.author_id
  left join public.editions e on e.work_id = w.id
 where w.title = 'The Sky Club';

commit;

-- Same day: the rest of his novels, imported through importOpenLibraryWork
-- (a one-off tsx script, not SQL). Open Library splits him across two author
-- records: OL230415A and OL7757930A. The importer matched both to the row
-- above by name.
--   A Short Time to Stay Here (2012)       OL24460406W  (OL16547793W is a bare duplicate)
--   That Bright Land (2016)                OL20032779W
--   The Holy Ghost Speakeasy and Revival   OL20570716W
--   My Mistress' Eyes Are Raven Black      OL25766558W
--   The Devil Hath a Pleasing Shape (2024) OL37566159W
--   In the Fullness of Time (2025)         OL42554968W
-- Two titles were fixed by hand afterwards: "That bright land" became
-- That Bright Land, and the importer's "Devil Hath a Pleasing Shape" got its "The" back.
-- His education books on OL230415A (Paideia, Teaching Critical Thinking, the
-- Elizabeth Spencer study) were left out on purpose.
