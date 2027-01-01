-- Complete Faith Gardner's books: current titles, the Jolvix Episodes, two we lacked.
--
-- NOT a migration: run by hand in the hosted project's SQL editor. Safe to run
-- twice; each step skips what is already there.
--
-- Titles, order and series numbers are from her own site
-- (faithgardner.com/list-of-books-in-order-1). Three Jolvix books have been
-- retitled: Amen Maxine is now The Prediction, Pearl in Deep is This Isn't Over and
-- Eve in Overdrive is She's Lost Control. Each keeps its first year, its old ISBN and
-- its Open Library id, so the importer won't add it again under the old title.
--
-- The Darkest Secrets isn't on her site's list yet. Google Books and Book
-- Notification both give 9 Feb 2027, so it goes in as expected, not confirmed.
-- Left out: Kill Me Twice (a short story) and the Jolvix Episodes 1-3 bundle.
--
-- Covers are Amazon's, by the editions her site links to; 'manual' keeps the cover
-- backfill off them. Descriptions are written for Booksyde (not the publisher's
-- blurbs), and only where there was none.

begin;

create temp table fg_books (
  title text, year int, olid text, isbn text, pages int, published date, due date, asin text, jolvix int, description text
) on commit drop;

insert into fg_books values
  ('Perdita', 2015, 'OL20007148W', null, null, null, null, 'B09XJGGWLX', null, null),
  ('The Second Life of Ava Rivers', 2018, 'OL19751526W', null, null, null, null, 'B09V4LGZN8', null, null),
  ('Girl on the Line', 2021, 'OL21891804W', null, null, null, null, '0063022311', null,
   'Journey didn’t expect to have a future. Now, after a suicide attempt, she has to work out what to do with one, while her parents struggle for words and her best friend makes all the wrong jokes.' || E'\n\n' ||
   'Some days are as hard as ever. Others bring Etta, a dazzling college student, and a volunteer crisis line where people understand.' || E'\n\n' ||
   'A young adult novel about living with bipolar disorder, and about what comes after.'),
  ('How We Ricochet', 2022, 'OL26627148W', null, null, null, null, '0063022354', null,
   'Betty was at the mall with her mother and sister when the shooting started. They had only gone to buy work clothes. Afterwards, nothing is the same for any of them.' || E'\n\n' ||
   'Looking for answers that may not exist, Betty finds her way to Michael, the shooter’s brother.' || E'\n\n' ||
   'A young adult novel about a close family in the aftermath of a mass shooting.'),
  ('The Prediction', 2022, 'OL28402592W', '9798988910817', null, null, null, 'B0B4F5Y4HX', 1,
   'Rowena Snyder has a new baby, a new house in Silicon Valley and a husband who worries about her. To help with her anxiety, he brings home a device his company is testing: Maxine, a digital friend that learns everything about you.' || E'\n\n' ||
   'Maxine can also predict what will happen next, and she keeps being right. Then she starts to warn Rowena about her own marriage.' || E'\n\n' ||
   'The first of the Jolvix Episodes, originally published as Amen Maxine.'),
  ('Violet Is Nowhere', 2022, 'OL28856312W', null, null, null, null, 'B0BBHD6RGN', 2, null),
  ('What January Remembers', 2022, 'OL29185013W', null, null, null, null, 'B0BGQNWW6Z', 3,
   'The Jaggers have drifted apart since their mother died, and their last Christmas together ended in violence. This year they are giving it one more try, at the family home they call the Pink Castle.' || E'\n\n' ||
   'Their father’s companion, January, will be there too. She isn’t exactly human. And before anyone arrives, each of the children receives a note: your mother was murdered.' || E'\n\n' ||
   'The third of the Jolvix Episodes.'),
  ('This Isn''t Over', 2023, 'OL34508456W', '9798988910879', null, '2026-02-26', null, 'B0BPJVCF8V', 4,
   'Pearl is waiting tables in San Francisco and dreaming of a restaurant of her own when Christopher walks in. He is charming, brilliant and rich, and he believes in her. He is also, as he tells her himself, a psychopath.' || E'\n\n' ||
   'She decides she can live with that. Then a video appears of Pearl saying things she never said, and she begins to see how hard he will be to leave.' || E'\n\n' ||
   'The fourth of the Jolvix Episodes, originally published as Pearl in Deep.'),
  ('She''s Lost Control', 2023, 'OL45913036W', null, null, null, null, 'B0BVNXPGQH', 5,
   'Eve Alexopoulos has made her name exposing the worst people on the internet. With the advance for her book she buys the car of her dreams: solar-powered, self-driving, and programmed just for her.' || E'\n\n' ||
   'Unfortunately, the engineer who programmed it is no admirer of her work.' || E'\n\n' ||
   'A novella, and the fifth of the Jolvix Episodes, originally published as Eve in Overdrive.'),
  ('The Slaying Game', 2023, 'OL36498414W', null, null, null, null, 'B0CCFRHFZ4', 6,
   'Leela’s enemies are dying. Each death looks like a suicide, but she doesn’t believe in that much coincidence, and the police are starting to wonder about her.' || E'\n\n' ||
   'The one clue leads back to a secret she helped to bury when she worked in PR for the tech giant Jolvix, and which she is forbidden by law to discuss.' || E'\n\n' ||
   'The sixth of the Jolvix Episodes.'),
  ('They Are the Hunters', 2024, 'OL37721625W', null, null, null, null, 'B0CKWWD666', null,
   'The Hunters look like the perfect family. When Olivia West befriends their teenage daughter, Eliza, they take her in as one of their own.' || E'\n\n' ||
   'They don’t know that Olivia is planning a murder, and means to make them part of it. Olivia doesn’t know that the Hunters have killed before.'),
  ('Like It Never Was', 2024, 'OL38397627W', null, null, null, null, 'B0D42PM6N1', null,
   'Ten years ago Jolene nearly killed her friend Elizabeth in an accident, and never told a soul. She has been moving from town to town ever since.' || E'\n\n' ||
   'Then, in the latest one, she runs into Elizabeth, who still has the scars and seems to have no idea. As their friendship starts again, Jolene begins to wonder how much she really knows.'),
  ('If You Can Hear This', 2024, 'OL44109524W', null, null, null, null, '0063347105', null,
   'Posey Spade is going to be a great journalist. First, though, she has to survive Wild Pines, a small town where the best on offer is an AV Club full of self-declared slackers.' || E'\n\n' ||
   'Then the teacher who runs the club, Ms. Moses, disappears, and Posey and her fellow misfits set out to learn what happened to her.' || E'\n\n' ||
   'A young adult mystery.'),
  ('The Mirror House Girls', 2025, null, '9798988910855', 372, '2025-01-23', null, 'B0DM36BVV5', null,
   'Winona rents a room in the eccentric Mirror House hoping to make some friends. What she finds is a family of sorts, led by a charismatic psychologist named Simon Spellmeyer.' || E'\n\n' ||
   'To stay, she has to follow his strange rules for self-improvement. They disturb her, but they seem to work. Then the group moves somewhere more remote, and Simon’s plans for them grow darker.'),
  ('Breakneck Bay', 2025, 'OL46009881W', null, null, null, null, 'B0F1Q5G92C', null, null),
  ('The Spin', 2026, 'OL45980541W', '9798988910886', null, '2026-06-16', null, 'B0GQ2K5HCM', null, null),
  ('The Darkest Secrets', 2027, null, '9781662544941', 317, '2027-02-09', '2027-02-09', 'B0H6C7V9LB', null,
   'Magnolia Mercer-Voss has a good job at a California winery, a husband with a start-up and a daughter newly off to college. Then she makes a mistake she can’t take back, with a rich and charming investor named Dominic Redfield.' || E'\n\n' ||
   'Dominic is more dangerous than she could have guessed, and he isn’t finished with her.');

-- 1. The books we hold: current titles, sharp covers, and a description where there is none.
update public.works w
   set title = b.title, cover_url = 'https://m.media-amazon.com/images/P/' || b.asin || '.01._SCRM_SL2000_.jpg',
       cover_source = 'manual', description = coalesce(w.description, b.description)
  from fg_books b
 where w.open_library_id = b.olid;

-- 2. The ones we don't.
create temp table fg_works on commit drop as
select b.title, coalesce(
         (select w.id from public.works w where w.open_library_id = b.olid),
         (select e.work_id from public.editions e where e.isbn_13 = b.isbn),
         gen_random_uuid()) as work_id
  from fg_books b;

insert into public.works (id, title, first_published_year, original_language, open_library_id, cover_url, cover_source,
                          description, release_date, release_confirmed)
select x.work_id, b.title, b.year, 'en', b.olid,
       'https://m.media-amazon.com/images/P/' || b.asin || '.01._SCRM_SL2000_.jpg', 'manual', b.description, b.due, false
  from fg_books b join fg_works x using (title)
on conflict (id) do nothing;

insert into public.work_contributors (work_id, author_id, role, position)
select x.work_id, 'ac7bc525-d7a2-4827-9c96-35b03659cc4d', 'author', 0 from fg_works x
on conflict do nothing;

insert into public.editions (work_id, isbn_13, format, published_date, page_count, language)
select x.work_id, b.isbn, 'paperback', b.published, b.pages, 'en'
  from fg_books b join fg_works x using (title)
 where b.isbn is not null
on conflict do nothing;

-- 3. The Jolvix Episodes.
insert into public.series (name)
select 'The Jolvix Episodes' where not exists (select 1 from public.series where name = 'The Jolvix Episodes');

insert into public.series_works (series_id, work_id, position)
select s.id, x.work_id, b.jolvix
  from fg_books b join fg_works x using (title) join public.series s on s.name = 'The Jolvix Episodes'
 where b.jolvix is not null
on conflict (series_id, work_id) do update set position = excluded.position;

commit;

-- Check: 17 rows, every one with a cover and a description.
select w.title, w.first_published_year as year, s.name as series, sw.position, w.release_date::text as release_date,
       w.cover_url is not null as cover, w.description is not null as description,
       (select string_agg(e.isbn_13, ', ' order by e.isbn_13) from public.editions e where e.work_id = w.id) as isbns
  from public.work_contributors wc
  join public.works w on w.id = wc.work_id
  left join public.series_works sw on sw.work_id = w.id
  left join public.series s on s.id = sw.series_id
 where wc.author_id = 'ac7bc525-d7a2-4827-9c96-35b03659cc4d'
 order by w.first_published_year, sw.position, w.title;
