-- Authors' books: who may change what, what followers hear, and what merging keeps.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

-- a: author of A. b: author of B. c: librarian. d: a reader who only follows. e: a reader who does neither.
insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-4000-8000-0000000000b' || w)::uuid, 'books_' || w || '@example.test', json_build_object('username', 'books_' || w)::jsonb
  from unnest(array['a', 'b', 'c', 'd', 'e']) w;
update profiles set role = 'librarian' where id = '00000000-0000-4000-8000-0000000000bc';
insert into authors (id, name) values
  ('10000000-0000-4000-8000-0000000000b1', 'Author A Test'),
  ('10000000-0000-4000-8000-0000000000b2', 'Author B Test'),
  ('10000000-0000-4000-8000-0000000000b3', 'Author A. Test');
insert into author_managers (author_id, user_id) values
  ('10000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000ba'),
  ('10000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000bb');
insert into author_profiles (author_id) values ('10000000-0000-4000-8000-0000000000b1'), ('10000000-0000-4000-8000-0000000000b2');
insert into works (id, title, description) values
  ('20000000-0000-4000-8000-0000000000b1', 'A''s book', 'As it was'),
  ('20000000-0000-4000-8000-0000000000b2', 'B''s book', null),
  ('20000000-0000-4000-8000-0000000000b3', 'Held, uncredited', 'Kept'),
  ('20000000-0000-4000-8000-0000000000b4', 'A''s book, filed twice', null);
insert into editions (work_id, isbn_13) values ('20000000-0000-4000-8000-0000000000b2', '9780000000002');
insert into work_contributors (work_id, author_id) values
  ('20000000-0000-4000-8000-0000000000b1', '10000000-0000-4000-8000-0000000000b1'),
  ('20000000-0000-4000-8000-0000000000b4', '10000000-0000-4000-8000-0000000000b1'),
  ('20000000-0000-4000-8000-0000000000b2', '10000000-0000-4000-8000-0000000000b2');

create function pg_temp.be(who text) returns void language sql as $$
  select set_config('role', case when who = '' then 'anon' else 'authenticated' end, true),
         set_config('request.jwt.claims', case when who = '' then '{}' else
           json_build_object('sub', '00000000-0000-4000-8000-0000000000b' || who, 'role', 'authenticated')::text end, true);
$$;
create function pg_temp.changed(q text) returns int language plpgsql as $$
declare n int; begin execute q; get diagnostics n = row_count; return n; end; $$;
create function pg_temp.req(t text) returns uuid language sql security definer as $$
  select id from public.catalog_requests where coalesce(title, note) = t order by created_at desc limit 1;
$$;

-- Store links ----------------------------------------------------------------
select pg_temp.be('a');
select lives_ok($$ insert into author_book_links (author_id, work_id, links) values ('10000000-0000-4000-8000-0000000000b1', '20000000-0000-4000-8000-0000000000b1', '[{"label": "Signed copies", "url": "https://a.test/shop"}]') $$, 'an author adds links to their book');
select throws_ok($$ insert into author_book_links (author_id, work_id) values ('10000000-0000-4000-8000-0000000000b1', '20000000-0000-4000-8000-0000000000b2') $$, '42501', null, 'not to someone else''s book');
select throws_ok($$ insert into author_book_links (author_id, work_id) values ('10000000-0000-4000-8000-0000000000b2', '20000000-0000-4000-8000-0000000000b2') $$, '42501', null, 'or as another author');
select throws_ok($$ update author_book_links set links = '[{"label": "x", "url": "javascript:alert(1)"}]' $$, '23514', null, 'web links only');
select throws_ok($$ update author_book_links set links = '[{"label": " ", "url": "https://a.test"}]' $$, '23514', null, 'with a name');
select throws_ok($$ update author_book_links set links = '[{"url": "https://a.test"}]' $$, '23514', null, 'a missing name counts as none');
select pg_temp.be('b');
select is(pg_temp.changed($$ update author_book_links set links = '[]' $$), 0, 'another author cannot change them');
select pg_temp.be('');
select is((select count(*)::int from author_book_links), 1, 'visitors see them');

-- The catalogue stays the catalogue's -------------------------------------------
select pg_temp.be('a');
select is(pg_temp.changed($$ update works set title = 'Mine now' where id = '20000000-0000-4000-8000-0000000000b1' $$), 0, 'authors cannot edit a book');
select throws_ok($$ insert into catalog_requests (kind, author_id, work_id, title) values ('correction', '10000000-0000-4000-8000-0000000000b1', '20000000-0000-4000-8000-0000000000b2', 'Sabotage') $$, '42501', null, 'or ask to change another author''s');
select throws_ok($$ insert into catalog_requests (kind, author_id, title) values ('new_book', '10000000-0000-4000-8000-0000000000b2', 'As B') $$, '42501', null, 'or ask as another author');
select throws_ok($$ insert into catalog_requests (kind, author_id, title, status) values ('new_book', '10000000-0000-4000-8000-0000000000b1', 'Approved!', 'approved') $$, '42501', null, 'or approve their own');
select throws_ok($$ insert into catalog_requests (kind, author_id, title, cover_path) values ('new_book', '10000000-0000-4000-8000-0000000000b1', 'Cover', '10000000-0000-4000-8000-0000000000b2/a.jpg') $$, '42501', null, 'or use another author''s picture');
select throws_ok($$ insert into catalog_requests (kind, author_id, work_id) values ('correction', '10000000-0000-4000-8000-0000000000b1', '20000000-0000-4000-8000-0000000000b1') $$, '23514', null, 'a correction says something');
select lives_ok($$ insert into catalog_requests (kind, author_id, work_id, title, release_date, release_confirmed) values ('correction', '10000000-0000-4000-8000-0000000000b1', '20000000-0000-4000-8000-0000000000b1', 'A''s Book', current_date + 30, true) $$, 'a correction to their own book');
select throws_ok($$ insert into catalog_requests (kind, author_id, work_id, note) values ('correction', '10000000-0000-4000-8000-0000000000b1', '20000000-0000-4000-8000-0000000000b1', 'again') $$, '23505', null, 'one at a time per book');
select lives_ok($$ insert into catalog_requests (kind, author_id, title, description, release_date, isbn_13, series_name, series_position, links)
  values ('new_book', '10000000-0000-4000-8000-0000000000b1', 'Next Year', 'Soon', current_date + 60, '9780000000019', 'The Test Cycle', 2, '[{"label": "Preorder", "url": "https://a.test/pre"}]') $$, 'a book to come');
select throws_ok($$ insert into catalog_requests (kind, author_id, title) values ('new_book', '10000000-0000-4000-8000-0000000000b1', ' next year ') $$, '23505', null, 'not asked for twice');
select lives_ok($$ insert into catalog_requests (kind, author_id, title, isbn_13) values ('new_book', '10000000-0000-4000-8000-0000000000b1', 'Clash', '9780000000002') $$, 'one with a taken ISBN');
select lives_ok($$ insert into catalog_requests (kind, author_id, title, description) values ('new_book', '10000000-0000-4000-8000-0000000000b1', 'Held, uncredited', 'Replaced?') $$, 'one we hold already');
select throws_ok($$ select review_catalog_request(pg_temp.req('Next Year'), 'approve') $$, '42501', 'librarians_only', 'authors do not decide');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('catalog-covers', 'x/a.jpg') $$, '42501', null, 'or put covers in the catalogue');
select pg_temp.be('b');
select is((select count(*)::int from catalog_requests), 0, 'requests are private');

-- Deciding ---------------------------------------------------------------------
select pg_temp.be('c');
select is((select count(*)::int from catalog_requests where status = 'pending'), 4, 'librarians see the queue');
select throws_ok($$ select review_catalog_request(pg_temp.req('Clash'), 'approve') $$, 'P0001', 'isbn_taken', 'an ISBN belongs to one book');
select throws_ok($$ select review_catalog_request(pg_temp.req('Clash'), 'reject') $$, 'P0001', 'message_needed', 'turning down needs a reason');
select lives_ok($$ select review_catalog_request(pg_temp.req('Clash'), 'reject', 'That ISBN is another book') $$, 'turned down');
select lives_ok($$ select review_catalog_request(pg_temp.req('A''s Book'), 'approve') $$, 'a correction goes through');
select is((select title || '|' || description || '|' || release_confirmed || '|' || (release_date = current_date + 30) from works where id = '20000000-0000-4000-8000-0000000000b1'), 'A''s Book|As it was|true|true', 'changing only what it named');
select lives_ok($$ select review_catalog_request(pg_temp.req('Next Year'), 'approve') $$, 'the new book is added');
select is((select count(*)::int from works w join work_contributors wc on wc.work_id = w.id join editions e on e.work_id = w.id join series_works sw on sw.work_id = w.id join author_book_links l on l.work_id = w.id
  where w.title = 'Next Year' and wc.author_id = '10000000-0000-4000-8000-0000000000b1' and e.isbn_13 = '9780000000019' and sw.position = 2 and l.links -> 0 ->> 'label' = 'Preorder' and not w.release_confirmed), 1, 'with credit, ISBN, series and links');
select throws_ok($$ select review_catalog_request(pg_temp.req('Next Year'), 'approve') $$, 'P0001', 'not_open', 'once');
select lives_ok($$ select review_catalog_request(pg_temp.req('Held, uncredited'), 'approve', p_work => '20000000-0000-4000-8000-0000000000b3') $$, 'a book we hold gains the credit');
select is((select count(*)::int || ' ' || min(w.description) from works w join work_contributors wc on wc.work_id = w.id where w.title = 'Held, uncredited'), '1 Kept', 'with no second copy and nothing replaced');

-- Ratings -------------------------------------------------------------------------
select pg_temp.be('a');
select throws_ok($$ insert into reviews (user_id, work_id, rating) values (auth.uid(), '20000000-0000-4000-8000-0000000000b1', 5) $$, '42501', 'own_book', 'no rating your own book');
select lives_ok($$ insert into reviews (user_id, work_id, rating) values (auth.uid(), '20000000-0000-4000-8000-0000000000b2', 4) $$, 'others'' are fine');
select lives_ok($$ select import_reading_history('[{"work_id": "20000000-0000-4000-8000-0000000000b1", "status": "read", "rating": 5}, {"work_id": "20000000-0000-4000-8000-0000000000b3", "status": "read"}]') $$, 'an import carries on past one');
select is((select count(*)::int from reviews where user_id = auth.uid()), 1, 'without its rating');
select is((select count(*)::int from user_books where user_id = auth.uid()), 2, 'but with the books');
select pg_temp.be('b');
select is(pg_temp.changed($$ delete from reviews $$), 0, 'authors cannot remove a review of their book');

-- Following ------------------------------------------------------------------------
reset role;
insert into author_follows (user_id, author_id) values ('00000000-0000-4000-8000-0000000000bd', '10000000-0000-4000-8000-0000000000b1');
insert into news_items (kind, key, headline, title, author_id, work_id) values
  ('release', 'release:test:1', 'Coming', 'A''s Book', '10000000-0000-4000-8000-0000000000b1', '20000000-0000-4000-8000-0000000000b1'),
  ('release', 'release:test:2', 'Coming', 'B''s book', '10000000-0000-4000-8000-0000000000b2', '20000000-0000-4000-8000-0000000000b2');
select ok(exists (select 1 from watched_authors(200) where author_id = '10000000-0000-4000-8000-0000000000b1'), 'the daily job looks up followed authors');
select pg_temp.be('d');
select is((select string_agg(title || ' ' || for_you || ' ' || followed, ',') from news_feed(50) where kind = 'release' and author_name is null), 'A''s Book true true', 'a follower hears about that author and no other');
select is((select string_agg(title, ',') from followed_upcoming()), 'A''s Book,Next Year', 'and sees what is coming, soonest first');
select pg_temp.be('e');
select is((select count(*)::int from news_feed(50) where kind = 'release' and author_name is null), 0, 'nobody else can tell');
select is((select count(*)::int from followed_upcoming()), 0, 'nothing without follows');

-- Totals ------------------------------------------------------------------------------
select lives_ok($$ select count_author_view('10000000-0000-4000-8000-0000000000b1'), count_buy_click('20000000-0000-4000-8000-0000000000b4') $$, 'a view and a click');
select throws_ok($$ select * from author_views_daily $$, '42501', null, 'not readable');
select pg_temp.be('a');
select count_author_view('10000000-0000-4000-8000-0000000000b1');
select lives_ok($$ insert into catalog_requests (kind, author_id, work_id, note) values ('correction', '10000000-0000-4000-8000-0000000000b1', '20000000-0000-4000-8000-0000000000b4', 'Same book') $$, 'one more request');
reset role;
select is((select views from author_views_daily where author_id = '10000000-0000-4000-8000-0000000000b1'), 1, 'authors looking at themselves do not count');

-- Merging -------------------------------------------------------------------------------
update works set release_date = null where id = '20000000-0000-4000-8000-0000000000b4';
select lives_ok($$ select merge_works('20000000-0000-4000-8000-0000000000b4', '20000000-0000-4000-8000-0000000000b1') $$, 'books merge');
select is((select (w.release_date is not null) || ' ' || (l.links #>> '{0,label}') || ' ' || c.clicks || ' ' || (select count(*) from catalog_requests r where r.work_id = w.id)
  from works w join author_book_links l on l.work_id = w.id join work_buy_clicks_daily c on c.work_id = w.id where w.id = '20000000-0000-4000-8000-0000000000b4'), 'true Signed copies 1 2', 'keeping date, links, clicks and requests');
select lives_ok($$ select merge_authors('10000000-0000-4000-8000-0000000000b3', '10000000-0000-4000-8000-0000000000b1') $$, 'authors merge');
select is((select count(*)::int from author_book_links where author_id = '10000000-0000-4000-8000-0000000000b3'), 2, 'links move with the page');
select is((select status::text from catalog_requests where note = 'Same book' and author_id = '10000000-0000-4000-8000-0000000000b3'), 'pending', 'open requests stay open');
delete from author_managers where author_id = '10000000-0000-4000-8000-0000000000b3';
select is((select status::text from catalog_requests where note = 'Same book'), 'withdrawn', 'until they stop managing the author');
select pg_temp.be('');
select is((select count(*)::int from author_book_links where author_id = '10000000-0000-4000-8000-0000000000b3'), 0, 'and their links come down');

select * from finish();
rollback;
