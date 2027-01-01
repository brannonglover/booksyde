-- File Emily McIntire's Never After books under their series, with sharp covers.
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue
-- on 29 Dec 2026 (through the REST API). Safe to run twice.
--
-- The six books weren't linked to a series. Google Books only had ~300px
-- thumbnails, a "Cover to be revealed" placeholder for Hexed, and an
-- "International Edition" cover for Scarred. These are the same designs from
-- Amazon and Goodreads; 'manual' keeps the cover backfill from replacing them.
-- Wretched's cover is in 2026-12-29-wretched-cover.sql.

begin;

insert into public.series (name)
select 'Never After'
 where not exists (select 1 from public.series where name = 'Never After');

update public.works w
   set cover_url = v.cover_url, cover_source = 'manual'
  from (values
    ('41e31d2a-8134-4ae3-a9c3-64a297dfb1f6'::uuid, 'https://m.media-amazon.com/images/P/1728278341.01._SCRM_SL2000_.jpg'), -- Hooked
    ('eccea8ed-ea16-4ac8-843f-80f0ca658eec'::uuid, 'https://m.media-amazon.com/images/S/compressed.photo.goodreads.com/books/1638802271i/59512586.jpg'), -- Scarred
    ('82edd9b7-5fdd-48fd-ae08-9393af2adf90'::uuid, 'https://m.media-amazon.com/images/P/1728275849.01._SCRM_SL2000_.jpg'), -- Twisted
    ('24d269ad-0b4c-47e9-a282-d05cf2ff0330'::uuid, 'https://m.media-amazon.com/images/P/1728275857.01._SCRM_SL2000_.jpg'), -- Crossed
    ('1d26d388-e436-497e-90ce-cfe93cfc30e5'::uuid, 'https://m.media-amazon.com/images/P/1728275865.01._SCRM_SL2000_.jpg')  -- Hexed
  ) as v (id, cover_url)
 where w.id = v.id;

insert into public.series_works (series_id, work_id, position)
select s.id, p.id, p.position
  from (values
    ('41e31d2a-8134-4ae3-a9c3-64a297dfb1f6'::uuid, 1), -- Hooked
    ('eccea8ed-ea16-4ac8-843f-80f0ca658eec'::uuid, 2), -- Scarred
    ('c776e6da-536b-4e1d-a83f-fd9245efe267'::uuid, 3), -- Wretched
    ('82edd9b7-5fdd-48fd-ae08-9393af2adf90'::uuid, 4), -- Twisted
    ('24d269ad-0b4c-47e9-a282-d05cf2ff0330'::uuid, 5), -- Crossed
    ('1d26d388-e436-497e-90ce-cfe93cfc30e5'::uuid, 6)  -- Hexed
  ) as p (id, position)
  join public.series s on s.name = 'Never After'
on conflict (series_id, work_id) do update set position = excluded.position;

commit;
