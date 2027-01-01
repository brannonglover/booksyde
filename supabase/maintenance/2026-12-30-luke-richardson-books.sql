-- Fill in Luke Richardson's books and file them under their three series.
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue on
-- 30 Dec 2026 (the same rows, through the REST API). Safe to run twice; each
-- step skips what is already there.
--
-- We held 3 of his books. Open Library has hardly any of the rest, and the
-- daily author job only adds what it finds there. Titles, order and years are
-- from his own site (lukerichardsonauthor.com, 30 Dec 2026); ISBNs are from
-- Google Books and booksellers.
--
-- The first International Detectives books came out under shorter titles
-- (Kathmandu, Hong Kong, Berlin, New York, Riga). Each keeps its first year, and
-- holds the old edition's ISBN and Open Library id so the importer doesn't add
-- it again under the old title. We held Hong Kong already: it's retitled here.
--
-- Left alone: Set You Free (The Liberator, with Steven Moore), and the 2022
-- photobooks Open Library files under his name, which aren't on his site.
--
-- Covers are Amazon's, by ISBN; 'manual' keeps the cover backfill off them.
-- Descriptions are written for Booksyde (not the publisher's blurbs).

begin;

create temp table lr_books (
  title text, series text, position int, year int, isbn text, isbn_10 text, published date, pages int,
  old_isbn text, olid text, with_hopton boolean, description text
) on commit drop;

insert into lr_books values
  ('The Giza Protocol', 'Eden Black', 2, 2023, '9781739352219', '1739352211', '2023-04-16', null, null, null, false,
   'Drought has drained Lake Nasser low enough to expose a temple nobody knew was there. Its hieroglyphs point to an ancient source of power, one that could change life for everyone or belong to whoever reaches it first.' || E'\n\n' ||
   'Eden Black follows the trail from the lake to the tunnels beneath the Giza Plateau, with a tycoon and a secret society close behind, and an enemy nearer to home than she would like.' || E'\n\n' ||
   'The second Eden Black thriller.'),
  ('The Atlantis Agenda', 'Eden Black', 3, 2023, '9781739352226', '173935222X', '2023-06-30', null, null, null, false,
   'An orb turns up in the ruins of an ancient Mexican city, covered in markings older than the city itself. Before anyone can study it, the orb is gone, and so is the team that found it.' || E'\n\n' ||
   'Eden Black sets out to bring her colleagues home and to learn what the orb has to do with Atlantis. Someone would much rather she didn’t.' || E'\n\n' ||
   'The third Eden Black thriller.'),
  ('The Titanic Deception', 'Eden Black', 4, 2023, '9781739352233', '1739352238', '2023-10-31', null, null, null, false,
   'A small-town doctor helps save a senator from an assassin, learns too much along the way, and becomes the next target.' || E'\n\n' ||
   'The trail draws Eden Black into a secret that has lasted since the Titanic went down in 1912, bound up with a relic from the ship and the fortune of a powerful family.' || E'\n\n' ||
   'The fourth Eden Black thriller.'),
  ('The Templar Enigma', 'Eden Black', 5, 2024, '9781739352240', '1739352246', '2024-06-23', null, null, null, false,
   'In 1314 the last Grand Master of the Knights Templar is said to have cursed his enemies as he burned. Centuries later, a Templar descendant believes the Seal of Solomon can set that curse loose, and send the world back to the Dark Ages.' || E'\n\n' ||
   'Eden Black has to stop him, and the closer she gets, the further the conspiracy seems to reach.' || E'\n\n' ||
   'The fifth Eden Black thriller.'),
  ('The Lotus Key', 'Eden Black', 6, 2024, '9781917462013', '1917462018', '2025-01-10', null, null, null, false,
   'Hidden at Angkor Wat is a relic said to control millions of minds. It could bring peace to the whole world, at the price of free will.' || E'\n\n' ||
   'Eden Black and her team race through the Cambodian jungle, past old minefields and hired guns, to keep it out of the wrong hands. Then she has to ask whether there are any right ones.' || E'\n\n' ||
   'The sixth Eden Black thriller.'),
  ('The Sahara Event', 'Eden Black', 7, 2025, '9781917462082', '1917462085', '2025-12-05', null, null, null, false,
   'Dr Eva Glass dies protecting a secret, and her last message sends Eden Black after the Eye of the Sahara, a crystal said to hold the knowledge of a lost civilisation.' || E'\n\n' ||
   'A rogue scientist wants to wake it. The last time that happened, a paradise turned to desert.' || E'\n\n' ||
   'The seventh Eden Black thriller, from the streets of Marrakech to a chamber older than recorded history.'),
  ('The Alchemist''s Codex', 'Eden Black', 8, 2026, '9781917462112', '1917462115', '2026-10-24', null, null, null, false,
   'A dead man is found inside Notre-Dame, and his body is hundreds of years old. The evidence points to Fulcanelli, the alchemist rumoured to have found the secret of eternal life.' || E'\n\n' ||
   'Eden Black has to reach his lost codex before a pharmaceutical billionaire who will kill to own it.' || E'\n\n' ||
   'The eighth Eden Black thriller.'),
  ('Kathmandu Killers', 'International Detectives', 1, 2019, '9781739352257', '1739352254', '2024-06-17', null, '9781091989610', 'OL24190369W', false,
   'Journalist Leo Keane is hired to find a politician’s missing daughter in Kathmandu. What he finds is a trafficking ring, and people with the power to keep it quiet.' || E'\n\n' ||
   'His best hope is Allissa, who runs a hidden refuge for those who have escaped it.' || E'\n\n' ||
   'The first International Detectives thriller, originally published as Kathmandu.'),
  ('Hong Kong Gone', 'International Detectives', 2, 2019, '9781739352264', '1739352262', '2024-06-18', null, '9781690180692', 'OL24390987W', false,
   'Isobel moved to Hong Kong for the job of a lifetime. Then she saw a murder, and now the people behind it are looking for her.' || E'\n\n' ||
   'Leo and Allissa have to get her out of the city alive, just as something from Leo’s past comes back to complicate everything.' || E'\n\n' ||
   'The second International Detectives thriller, originally published as Hong Kong.'),
  ('Berlin Underground', 'International Detectives', 3, 2020, '9781739352271', '1739352270', '2024-06-18', null, '9798647950307', 'OL30588182W', false,
   'A fashion tycoon has vanished in Berlin. Looking for him takes Leo and Allissa into the city’s underground clubs and the Cold War ruins of Teufelsberg, and between two gangs at war.' || E'\n\n' ||
   'Somewhere beneath it all is a secret decades old, and someone is still killing to keep it.' || E'\n\n' ||
   'The third International Detectives thriller, originally published as Berlin.'),
  ('New York Nightfall', 'International Detectives', 4, 2020, '9781739352288', '1739352289', '2024-06-18', null, '9798699884926', 'OL30813216W', false,
   'Andy and Emma go to New York hoping a holiday will mend things between them. Then Andy disappears, in a city already frightened of a serial killer.' || E'\n\n' ||
   'Leo and Allissa join forces with local private investigator Niki Zadid to find him, and the search leads them closer to the killer than any of them planned.' || E'\n\n' ||
   'The fourth International Detectives thriller, originally published as New York.'),
  ('Riga Rising', 'International Detectives', 5, 2021, '9781739352295', '1739352297', '2024-06-18', null, '9798488597174', 'OL31043313W', false,
   'To claim her inheritance, Andreja Panasenko must find the sister who vanished as a child nearly fifty years ago. Then Andreja goes missing too.' || E'\n\n' ||
   'Leo and Allissa follow the trail to Riga, and back into the politics and secrets of Soviet Latvia.' || E'\n\n' ||
   'The fifth International Detectives thriller, originally published as Riga.'),
  ('Istanbul Icarus', 'International Detectives', 6, 2022, '9781917462006', '191746200X', null, 226, null, null, false,
   'Brent Fasslane, an exiled American conspiracy theorist, disappears in Istanbul just as his book about corrupt governments starts to sell. The more people read it, the angrier the world becomes.' || E'\n\n' ||
   'Leo and Allissa have to find him before the unrest turns into something worse, in a city that is good at hiding people.' || E'\n\n' ||
   'The sixth International Detectives thriller.'),
  ('Shadow of the Sunstone', 'Sierra Byrd''s Airborne Archaeological Adventures', 1, 2025, '9781917462068', '1917462069', '2025-06-12', null, null, null, true,
   'After twenty years in the Air Force, Sierra Byrd wants a quiet life in the Caribbean with her old Dakota C-47. Then an archaeologist arrives with a Maya relic rumoured to hold the secret of eternal youth.' || E'\n\n' ||
   'Someone is willing to kill for it, and to experiment on people along the way. Byrd is the one in a position to stop them.' || E'\n\n' ||
   'The first of Sierra Byrd’s airborne adventures, written with John Hopton.'),
  ('Curse of the Jade Idol', 'Sierra Byrd''s Airborne Archaeological Adventures', 2, 2026, '9781917462105', '1917462107', '2026-05-21', 446, null, null, true,
   'Sierra Byrd’s old mentor is in trouble with the underworld, and she has never left a partner behind. Getting him out means finding the Jade Idol, in a Caribbean country falling to a militia.' || E'\n\n' ||
   'Isabella, whose Taíno heritage holds the clues, may be the only person who can lead her to it.' || E'\n\n' ||
   'The second of Sierra Byrd’s airborne adventures, written with John Hopton.');

-- 1. John Hopton, co-author of the Sierra Byrd books.
insert into public.authors (name)
select 'John Hopton' where not exists (select 1 from public.authors where name = 'John Hopton');

-- 2. Hong Kong becomes Hong Kong Gone, with its new cover.
update public.works w
   set title = b.title, description = b.description, cover_source = 'manual',
       cover_url = 'https://m.media-amazon.com/images/P/' || b.isbn_10 || '.01._SCRM_SL2000_.jpg'
  from lr_books b
 where b.title = 'Hong Kong Gone' and w.open_library_id = b.olid and w.title = 'Hong Kong';

-- 3. The books we don't hold.
create temp table lr_works on commit drop as
select b.title, coalesce(
         (select w.id from public.works w where w.open_library_id = b.olid),
         (select e.work_id from public.editions e where e.isbn_13 = b.isbn),
         gen_random_uuid()) as work_id
  from lr_books b;

insert into public.works (id, title, first_published_year, original_language, open_library_id, cover_url, cover_source, description)
select x.work_id, b.title, b.year, 'en', b.olid,
       'https://m.media-amazon.com/images/P/' || b.isbn_10 || '.01._SCRM_SL2000_.jpg', 'manual', b.description
  from lr_books b join lr_works x using (title)
on conflict (id) do nothing;

insert into public.work_contributors (work_id, author_id, role, position)
select x.work_id, 'f7e61aeb-b702-41fc-bda4-95d64d9da308', 'author', 0 from lr_works x
on conflict do nothing;

insert into public.work_contributors (work_id, author_id, role, position)
select x.work_id, (select a.id from public.authors a where a.name = 'John Hopton' order by a.created_at limit 1), 'author', 1
  from lr_books b join lr_works x using (title)
 where b.with_hopton
on conflict do nothing;

insert into public.editions (work_id, isbn_13, isbn_10, format, published_date, page_count, language)
select x.work_id, b.isbn, b.isbn_10, 'paperback', b.published, b.pages, 'en'
  from lr_books b join lr_works x using (title)
on conflict do nothing;

insert into public.editions (work_id, isbn_13, format, language)
select x.work_id, b.old_isbn, 'other', 'en'
  from lr_books b join lr_works x using (title)
 where b.old_isbn is not null
on conflict do nothing;

-- 4. The series, with The Ark Files (already held) as Eden Black #1.
insert into public.series (name)
select distinct b.series from lr_books b
 where not exists (select 1 from public.series s where s.name = b.series);

insert into public.series_works (series_id, work_id, position)
select s.id, x.work_id, b.position
  from lr_books b join lr_works x using (title) join public.series s on s.name = b.series
union all
select s.id, w.id, 1 from public.series s, public.works w
 where s.name = 'Eden Black' and w.open_library_id = 'OL34956574W'
on conflict (series_id, work_id) do update set position = excluded.position;

-- The Ark Files first came out in 2022; we had its 2023 paperback's year.
update public.works set first_published_year = 2022
 where open_library_id = 'OL34956574W' and first_published_year = 2023;

commit;

-- Check: 17 rows (16 in a series, plus Set You Free).
select s.name as series, sw.position, w.title, w.first_published_year as year,
       (select string_agg(e.isbn_13, ', ' order by e.isbn_13) from public.editions e where e.work_id = w.id) as isbns
  from public.work_contributors wc
  join public.works w on w.id = wc.work_id
  left join public.series_works sw on sw.work_id = w.id
  left join public.series s on s.id = sw.series_id
 where wc.author_id = 'f7e61aeb-b702-41fc-bda4-95d64d9da308'
 order by s.name nulls last, sw.position;
