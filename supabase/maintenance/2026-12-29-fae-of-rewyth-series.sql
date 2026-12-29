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

-- Descriptions, written for Booksyde (not the publisher's blurbs).
update public.works
   set description = 'Years ago, Jade Farrow’s father saved his own skin by striking a bargain with the fae king. Now the debt has come due, and Jade is the payment: she is to marry one of the king’s five sons. Other human brides have gone to Rewyth before her. None of them lived.' || E'\n\n' ||
         'Her husband is Malachi, heir to the throne and known across the realm as the Prince of Shadows. He is feared by almost everyone, resented by his brothers, and may be the only one who can keep her alive.' || E'\n\n' ||
         'A slow-burn, enemies-to-lovers fantasy about an arranged marriage, and the first book in the Fae of Rewyth series.'
 where open_library_id = 'OL34426062W';

update public.works
   set description = 'Jade has outlived her wedding night, which is more than any bride before her could say. But safety is still a long way off. Among humans again in the kingdom of Fearford, she finds herself speaking up for the fae more and more.' || E'\n\n' ||
         'Malachi is bound to his mother’s plan for peace between their peoples, and forced to answer to human rule. The more he learns about his family’s secrets and his wife’s destiny, the more danger she seems to be in.' || E'\n\n' ||
         'Old prophecies and new enemies test their bond in the second Fae of Rewyth book.'
 where open_library_id = 'OL31088196W';

update public.works
   set description = 'Jade is back in Rewyth with a power she can’t explain and very few people she can trust. She isn’t sure Malachi is one of them, whatever her heart has to say about it.' || E'\n\n' ||
         'Malachi is king now, with a court waiting for him to stumble and a war coming against the mighty Paragon. He has a kingdom to defend and a human wife to protect, even though her magic could prove a danger to them all.' || E'\n\n' ||
         'The third Fae of Rewyth book.'
 where open_library_id = 'OL37873356W';

update public.works
   set description = 'War has come to Rewyth, and Jade has only just escaped it with her life. There is no time to recover. She and Malachi are taken from their home to the Paragon’s temple, where she must face the Trials of Glory and prove herself to the Saints.' || E'\n\n' ||
         'Malachi can only watch as each test pushes her further. The two of them have never been closer, but new powers and long-buried truths are drawing Jade towards the role she was born for: peacemaker.' || E'\n\n' ||
         'The fourth Fae of Rewyth book.'
 where open_library_id = 'OL36496754W';

update public.works
   set description = 'Jade has accepted her destiny. As peacemaker, with Malachi beside her, she has been charged by the Saints with bringing peace to every land, and it is not something she can do alone.' || E'\n\n' ||
         'The hardest fight may be within. Light and darkness are both pulling at her, and if the darkness wins, she could lose everyone she set out to save, herself included.' || E'\n\n' ||
         'The fifth and final Fae of Rewyth book brings Jade and Malachi’s story to a close.'
 where open_library_id = 'OL36495108W';

commit;
