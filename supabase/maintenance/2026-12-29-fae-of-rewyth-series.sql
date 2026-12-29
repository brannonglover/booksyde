-- File Emily Blackwood's Fae of Rewyth books under their series, with sharp covers.
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue
-- on 29 Dec 2026 (through the REST API). Safe to run twice.
--
-- Open Library holds no series for her books, so the importer never grouped
-- them. House of Lies and Sorrow had no cover and the others had ~300px Google
-- thumbnails. These are the matching front covers from Goodreads and Amazon;
-- 'manual' keeps the cover backfill from replacing them. (Goodreads' image for
-- War of Wrath and Ruin's ISBN, 198966639, is the back cover: don't use it.)

begin;

insert into public.series (name)
select 'Fae of Rewyth'
 where not exists (select 1 from public.series where name = 'Fae of Rewyth');

update public.works w
   set title = v.title, cover_url = v.cover_url, cover_source = 'manual'
  from (values
    ('OL34426062W', 'House of Lies and Sorrow',   'https://m.media-amazon.com/images/S/compressed.photo.goodreads.com/books/1663204361i/62594234.jpg'),
    ('OL31088196W', 'Prince of Sins and Shadows', 'https://m.media-amazon.com/images/S/compressed.photo.goodreads.com/books/1666149848i/63037227.jpg'),
    ('OL37873356W', 'War of Wrath and Ruin',      'https://m.media-amazon.com/images/S/compressed.photo.goodreads.com/books/1664497729i/62826918.jpg'),
    ('OL36496754W', 'Trials of Saints and Glory', 'https://m.media-amazon.com/images/P/1958968048.01._SCRM_SL2000_.jpg'),
    ('OL36495108W', 'Queen of Fae and Fortune',   'https://m.media-amazon.com/images/S/compressed.photo.goodreads.com/books/1685037296i/160881097.jpg')
  ) as v (olid, title, cover_url)
 where w.open_library_id = v.olid;

insert into public.series_works (series_id, work_id, position)
select s.id, w.id, p.position
  from (values ('OL34426062W', 1), ('OL31088196W', 2), ('OL37873356W', 3),
               ('OL36496754W', 4), ('OL36495108W', 5)) as p (olid, position)
  join public.works w on w.open_library_id = p.olid
  join public.series s on s.name = 'Fae of Rewyth'
on conflict (series_id, work_id) do update set position = excluded.position;

commit;
