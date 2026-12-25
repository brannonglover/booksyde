-- Complete the Dream Harbor series and remove a reseller box set.
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue
-- on 19 Dec 2026. Safe to run twice.
--
-- "Dream Harbor Series 5 Book Collection Set- the Pumpkin Spice Café, …"
-- (eb931dd8, OL44584261W) was a reseller's box-set listing (Mind Quest Inc,
-- "2021") imported from search earlier that day. No reader had shelved,
-- reviewed or logged it; it was deleted with its contributor and edition rows.
--
-- The series (6c83f336) held only The Pumpkin Spice Café (#1) and The
-- Gingerbread Bakery (no position). Books 2–4 were imported through
-- importOpenLibraryWork, which filed them in the series without positions:
--   The Cinnamon Bun Book Store         OL37585489W
--   The Christmas Tree Farm             OL37826945W
--   The Strawberry Patch Pancake House  OL44077231W
-- The Christmas Tree Farm and The Pumpkin Spice Café also got HarperCollins
-- UK publisher covers (Google volumes w5nxEAAAQBAJ, 4D2rEAAAQBAJ) in place
-- of ~300px thumbnails.

begin;

delete from public.work_contributors where work_id = 'eb931dd8-0771-4250-993e-9856d9514594';
delete from public.editions          where work_id = 'eb931dd8-0771-4250-993e-9856d9514594';
delete from public.works             where id      = 'eb931dd8-0771-4250-993e-9856d9514594';

update public.series_works sw
   set position = p.position
  from (values ('OL34337924W', 1), ('OL37585489W', 2), ('OL37826945W', 3),
               ('OL44077231W', 4), ('OL42395220W', 5)) as p (olid, position),
       public.works w
 where w.open_library_id = p.olid
   and sw.work_id = w.id
   and sw.series_id = '6c83f336-a9d6-4125-8f51-a1499b429674';

-- Check, then COMMIT (or ROLLBACK).
select sw.position, w.title, w.first_published_year
  from public.series_works sw
  join public.works w on w.id = sw.work_id
 where sw.series_id = '6c83f336-a9d6-4125-8f51-a1499b429674'
 order by sw.position;

commit;
