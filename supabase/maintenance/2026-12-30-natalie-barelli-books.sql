-- Complete Natalie Barelli's books: the four we lacked, sharp covers, descriptions.
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue on
-- 30 Dec 2026 (the same rows, through the REST API). Safe to run twice; each
-- step skips what is already there.
--
-- Titles are from her own site (nataliebarelli.com, 30 Dec 2026), which lists
-- these 11; ISBNs and dates are from Google Books and Sourcebooks. The Model
-- Family is due 6 July 2027 by her site and Google Books alike, so its date is
-- marked confirmed.
--
-- Open Library drops the "The" from The Accident and The Housekeeper. Each book
-- holds its Open Library id, so the importer won't add it again. The translations
-- it lists (Infidèle, L'Incidente, Was Geschah Mit Molly?) are left out.
--
-- Covers are Amazon's and Goodreads' of the designs on her site; 'manual' keeps the
-- cover backfill off them. Descriptions are written for Booksyde (not the
-- publisher's blurbs); The Housewife already had one and keeps it.

begin;

create temp table nb_books (
  title text, year int, olid text, isbn text, pages int, published date, due date, cover text, description text
) on commit drop;

insert into nb_books values
  ('Until I Met Her', 2016, 'OL24773025W', '9781611099829', null, null, null,
   'https://m.media-amazon.com/images/P/B01N9SZ8YZ.01._SCRM_SL2000_.jpg',
   'Emma Fern is happily married and running her own business when she meets her favourite crime writer, Beatrice. They become friends, and Emma is drawn into a world of money and success.' || E'\n\n' ||
   'Then Beatrice asks a favour. She has written a different kind of novel, and wants Emma to pretend to be its author. It sounds like fun, and for a while it is.' || E'\n\n' ||
   'The first Emma Fern book.'),
  ('After He Killed Me', 2017, 'OL29233353W', '9781542046992', null, '2017-10-19', null,
   'https://m.media-amazon.com/images/P/B06ZZGFHMM.01._SCRM_SL2000_.jpg',
   'Emma Fern is a prize-winning author with a husband she adores, and everyone is waiting for her second book. The trouble is that she didn’t write the first one.' || E'\n\n' ||
   'Her husband, Jim, knows more than is good for either of them, and has plans of his own. Emma has no intention of fighting fair.' || E'\n\n' ||
   'The second Emma Fern book, best read after Until I Met Her.'),
  ('Missing Molly', 2018, 'OL24620449W', '9781464247514', null, null, null,
   'https://m.media-amazon.com/images/S/compressed.photo.goodreads.com/books/1777632123i/37648938.jpg',
   'Rachel has a partner, a small daughter and a quiet job at a local London paper. Then the paper decides to make a podcast about a cold case: Molly Forster, who vanished at twelve after her family was murdered.' || E'\n\n' ||
   'Rachel knows exactly what happened to Molly, because she is Molly. And the person she has been hiding from is still out there.'),
  ('The Loyal Wife', 2018, 'OL26329737W', '9780648225935', 270, null, null,
   'https://m.media-amazon.com/images/P/B07D6GHKN5.01._SCRM_SL2000_.jpg',
   'Tamra thought she had the perfect husband until she found out that Mike was having an affair. Now she means to ruin him, while playing the devoted wife.' || E'\n\n' ||
   'She has just the thing to do it with: a terrible secret of his that she once meant to take to her grave. But as her plan slips out of her control, it becomes clear that she doesn’t know the whole story.'),
  ('The Accident', 2019, 'OL21645342W', '9780648225966', 300, '2019-01-22', null,
   'https://m.media-amazon.com/images/P/1464247536.01._SCRM_SL2000_.jpg',
   'Katherine knew she’d had too much to drink. But it was late, the roads were empty, and her new friend Eve said it would be fine.' || E'\n\n' ||
   'It wasn’t. Eve is the only witness, and she has promised to help make it all go away. Katherine just has to trust her.'),
  ('The Housekeeper', 2019, 'OL21882711W', '9780648225973', 266, '2019-10-31', null,
   'https://m.media-amazon.com/images/P/B07ZV1BCC4.01._SCRM_SL2000_.jpg',
   'Hannah Wilson has hired a new housekeeper. She has no idea that she and Claire share a past, or that Claire hasn’t forgotten it.' || E'\n\n' ||
   'But Claire isn’t the only one keeping secrets, and everyone in that house seems to have something to hide.'),
  ('Unfaithful', 2020, 'OL23675639W', '9781800190955', 288, '2020-11-27', null,
   'https://m.media-amazon.com/images/P/B08JH3BP9K.01._SCRM_SL2000_.jpg',
   'Anna’s best student is dead, and two wine glasses by the sink have just told her that her husband is having an affair. She goes home and cooks dinner as if nothing had happened.' || E'\n\n' ||
   'She needs this marriage to last, because of a secret that would destroy everything she has given up so much for. Then the police come asking about her student, and someone starts sending threats.'),
  ('Unforgivable', 2022, 'OL28760633W', '9781800191532', 304, '2022-07-26', null,
   'https://m.media-amazon.com/images/P/B0B46SQPSD.01._SCRM_SL2000_.jpg',
   'Becoming Charlie’s stepmother is the best thing that ever happened to her, and the little girl is happy at last. Then Charlie’s mother, Bronwyn, comes back without warning, full of gifts and promises.' || E'\n\n' ||
   'Nobody wants to hear the new wife’s worries. But she and Bronwyn have a history, and she knows how far Bronwyn will go. What Bronwyn doesn’t know is how far she’ll go herself.'),
  ('Finders Keepers', 2023, 'OL36490991W', '9781464247507', null, null, null,
   'https://m.media-amazon.com/images/P/1464247501.01._SCRM_SL2000_.jpg',
   'Two years ago Rose lost the laptop that held her teenage diary, and everything she had confessed in it. Now she has found it again, in a bookshop window, with someone else’s name on the cover.' || E'\n\n' ||
   'To find out how Emily Harper got hold of her secrets, Rose works her way into the author’s life. The closer she gets, the more she starts to remember.'),
  ('The Housewife', 2026, 'OL45344771W', '9781464247552', 368, '2026-06-30', null,
   'https://m.media-amazon.com/images/P/1464292302.01._SCRM_SL2000_.jpg', null),
  ('The Model Family', 2027, null, '9781464247569', 352, '2027-07-06', '2027-07-06',
   'https://m.media-amazon.com/images/P/1464247560.01._SCRM_SL2000_.jpg',
   'Nora has always wanted a family. So when her co-worker Josh asks her to pose as his girlfriend at his family’s Thanksgiving dinner, she says yes.' || E'\n\n' ||
   'It’s only a favour. But Nora wants Josh, and she wants his family every bit as much.');

-- 1. The books we hold: full titles, sharp covers, and a description where there is none.
update public.works w
   set title = b.title, cover_url = b.cover, cover_source = 'manual', description = coalesce(w.description, b.description)
  from nb_books b
 where w.open_library_id = b.olid;

-- 2. The ones we don't.
create temp table nb_works on commit drop as
select b.title, coalesce(
         (select w.id from public.works w where w.open_library_id = b.olid),
         (select e.work_id from public.editions e where e.isbn_13 = b.isbn),
         gen_random_uuid()) as work_id
  from nb_books b;

insert into public.works (id, title, first_published_year, original_language, open_library_id, cover_url, cover_source,
                          description, release_date, release_confirmed)
select x.work_id, b.title, b.year, 'en', b.olid, b.cover, 'manual', b.description, b.due, b.due is not null
  from nb_books b join nb_works x using (title)
on conflict (id) do nothing;

insert into public.work_contributors (work_id, author_id, role, position)
select x.work_id, '7942b7fd-0c0e-4b26-96bf-92d1ce31d1e6', 'author', 0 from nb_works x
on conflict do nothing;

insert into public.editions (work_id, isbn_13, format, published_date, page_count, language)
select x.work_id, b.isbn, 'paperback', b.published, b.pages, 'en'
  from nb_books b join nb_works x using (title)
on conflict do nothing;

-- 3. The two Emma Fern books as a series.
insert into public.series (name)
select 'Emma Fern' where not exists (select 1 from public.series where name = 'Emma Fern');

insert into public.series_works (series_id, work_id, position)
select s.id, x.work_id, case x.title when 'Until I Met Her' then 1 else 2 end
  from nb_works x join public.series s on s.name = 'Emma Fern'
 where x.title in ('Until I Met Her', 'After He Killed Me')
on conflict (series_id, work_id) do update set position = excluded.position;

commit;

-- Check: 11 rows, every one with a cover and a description.
select w.title, w.first_published_year as year, s.name as series, sw.position, w.release_date,
       w.cover_url is not null as cover, w.description is not null as description,
       (select string_agg(e.isbn_13, ', ' order by e.isbn_13) from public.editions e where e.work_id = w.id) as isbns
  from public.work_contributors wc
  join public.works w on w.id = wc.work_id
  left join public.series_works sw on sw.work_id = w.id
  left join public.series s on s.id = sw.series_id
 where wc.author_id = '7942b7fd-0c0e-4b26-96bf-92d1ce31d1e6'
 order by w.first_published_year, w.title;
