-- What authors can see and share: totals only, theirs only, and addresses that keep working.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

-- a: author of A. b: author of B. c: admin. 1 to 5: readers; 5 is new here.
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
select ('00000000-0000-4000-8000-0000000000d' || w)::uuid, 'grow_' || w || '@example.test', now(), json_build_object('username', 'grow_' || w)::jsonb
  from unnest(array['a', 'b', 'c', '1', '2', '3', '4', '5']) w;
update profiles set role = 'admin' where id = '00000000-0000-4000-8000-0000000000dc';
update profiles set created_at = now() - interval '9 days' where username like 'grow\__' and username <> 'grow_5';
-- 3: A, filed twice. 4: A, filed a third time. 5: nobody's.
insert into authors (id, name, slug) values
  ('10000000-0000-4000-8000-0000000000d1', 'Grow A Test', 'grow-a-test'),
  ('10000000-0000-4000-8000-0000000000d2', 'Grow B Test', 'grow-b-test'),
  ('10000000-0000-4000-8000-0000000000d3', 'Grow A. Test', 'grow-a-old'),
  ('10000000-0000-4000-8000-0000000000d4', 'Grow, A Test', null),
  ('10000000-0000-4000-8000-0000000000d5', 'Grow A Old', null);
insert into author_managers (author_id, user_id) values
  ('10000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000da'),
  ('10000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000db');
-- 1: five readers. 2: two. 3: B's. 4: 1 again.
insert into works (id, title) values
  ('20000000-0000-4000-8000-0000000000d1', 'Well read'), ('20000000-0000-4000-8000-0000000000d2', 'Barely read'),
  ('20000000-0000-4000-8000-0000000000d3', 'By B'), ('20000000-0000-4000-8000-0000000000d4', 'Well read, again');
insert into work_contributors (work_id, author_id) values
  ('20000000-0000-4000-8000-0000000000d1', '10000000-0000-4000-8000-0000000000d1'),
  ('20000000-0000-4000-8000-0000000000d2', '10000000-0000-4000-8000-0000000000d1'),
  ('20000000-0000-4000-8000-0000000000d3', '10000000-0000-4000-8000-0000000000d2');
insert into user_books (user_id, work_id, status)
select ('00000000-0000-4000-8000-0000000000d' || n)::uuid, '20000000-0000-4000-8000-0000000000d1', (case when n < 4 then 'read' when n = 4 then 'reading' else 'want_to_read' end)::reading_status
  from generate_series(1, 5) n;
insert into user_books (user_id, work_id, status) values
  ('00000000-0000-4000-8000-0000000000d1', '20000000-0000-4000-8000-0000000000d2', 'reading'),
  ('00000000-0000-4000-8000-0000000000d2', '20000000-0000-4000-8000-0000000000d2', 'read');
insert into reviews (user_id, work_id, rating, body) values
  ('00000000-0000-4000-8000-0000000000d1', '20000000-0000-4000-8000-0000000000d1', 4, 'Good'),
  ('00000000-0000-4000-8000-0000000000d2', '20000000-0000-4000-8000-0000000000d1', 5, null);
insert into author_follows (user_id, author_id, created_at) values
  ('00000000-0000-4000-8000-0000000000d1', '10000000-0000-4000-8000-0000000000d1', now()),
  ('00000000-0000-4000-8000-0000000000d2', '10000000-0000-4000-8000-0000000000d1', now() - interval '8 days');

create function pg_temp.be(who text) returns void language sql as $$
  select set_config('role', case when who = '' then 'anon' else 'authenticated' end, true),
         set_config('request.jwt.claims', case when who = '' then '{}' else
           json_build_object('sub', '00000000-0000-4000-8000-0000000000d' || who, 'role', 'authenticated')::text end, true);
$$;
create function pg_temp.week(n int, k text) returns text language sql as $$
  select author_insights('10000000-0000-4000-8000-0000000000d1') -> 'weeks' -> (11 - n) ->> k;
$$;
create function pg_temp.book(t text) returns text language sql as $$
  select concat_ws('|', b ->> 'readers', coalesce(b ->> 'want', '-'), coalesce(b ->> 'reading', '-'), coalesce(b ->> 'finished', '-'), b ->> 'ratings_count', b ->> 'reviews', b ->> 'clicks')
    from jsonb_array_elements(author_insights('10000000-0000-4000-8000-0000000000d1') -> 'books') b where b ->> 'title' = t;
$$;

-- Links ----------------------------------------------------------------------------
select pg_temp.be('');
select is(count_promo_visit('Grow-A-Test'), '10000000-0000-4000-8000-0000000000d1'::uuid, 'a visit from an author''s link counts');
select is(count_promo_visit('10000000-0000-4000-8000-0000000000d1'), '10000000-0000-4000-8000-0000000000d1'::uuid, 'by id, too');
select is(count_promo_visit('10000000-0000-4000-8000-0000000000d3'), null, 'not for an author who hasn''t claimed their page');
select is(count_promo_visit('nobody'' or 1=1'), null, 'or for nonsense');
select throws_ok($$ select record_author_referral('grow-a-test') $$, '42501', null, 'visitors have not joined');
select throws_ok($$ select author_insights('10000000-0000-4000-8000-0000000000d1') $$, '42501', null, 'or a page of insights');
select count_buy_click('20000000-0000-4000-8000-0000000000d1');
select count_author_view('10000000-0000-4000-8000-0000000000d1');
select pg_temp.be('a');
select is(count_promo_visit('grow-a-test'), null, 'nor does the author trying it out');
select pg_temp.be('1');
select is(record_author_referral('grow-a-test'), null, 'someone here already was not brought by a link');
select pg_temp.be('5');
select is(record_author_referral('grow-a-test'), '10000000-0000-4000-8000-0000000000d1'::uuid, 'a new reader was');
select is(record_author_referral('grow-b-test'), null, 'by one author only');
select throws_ok($$ select * from author_referrals $$, '42501', null, 'and nobody can look up who');

-- Insights --------------------------------------------------------------------------
select pg_temp.be('b');
select throws_ok($$ select author_insights('10000000-0000-4000-8000-0000000000d1') $$, '42501', 'not_yours', 'not another author''s');
select pg_temp.be('c');
select throws_ok($$ select author_insights('10000000-0000-4000-8000-0000000000d1') $$, '42501', 'not_yours', 'not even for admins');
select pg_temp.be('a');
select is(pg_temp.book('Well read'), '5|1|1|3|2|1|1', 'a book''s totals');
select is(pg_temp.book('Barely read'), '2|-|-|-|0|0|0', 'with no split while it could point at someone');
select is(jsonb_array_length(author_insights('10000000-0000-4000-8000-0000000000d1') -> 'books'), 2, 'their books only');
select is(concat_ws('|', pg_temp.week(0, 'views'), pg_temp.week(0, 'clicks'), pg_temp.week(0, 'follows'), pg_temp.week(0, 'visits'), pg_temp.week(1, 'follows')), '1|1|1|2|1', 'this week, and last week''s follow in its own');
select is(author_insights('10000000-0000-4000-8000-0000000000d1') ->> 'new_readers', '1', 'and who joined, as a number');
select unalike(author_insights('10000000-0000-4000-8000-0000000000d1')::text, '%user%', 'nothing about any reader');

-- Founding Authors --------------------------------------------------------------------
select throws_ok($$ select set_founding_author('10000000-0000-4000-8000-0000000000d1', true) $$, '42501', 'admins_only', 'not for the asking');
update authors set is_founding = true where id = '10000000-0000-4000-8000-0000000000d1';
select is((select is_founding from authors where id = '10000000-0000-4000-8000-0000000000d1'), false, 'or the taking');
select submit_author_claim('10000000-0000-4000-8000-0000000000d5', p_website => 'https://a.test');
select lives_ok($$ update author_claims set wants_founding = true $$, 'though a claimant can ask');
select throws_ok($$ update author_claims set status = 'approved' $$, '42501', null, 'and change nothing else');
select pg_temp.be('b');
update author_claims set wants_founding = false;
select pg_temp.be('c');
select is((select wants_founding from author_claims where author_id = '10000000-0000-4000-8000-0000000000d5'), true, 'nor can anyone else change it');
select throws_ok($$ update authors set is_founding = true where id = '10000000-0000-4000-8000-0000000000d1' $$, '42501', null, 'not even an admin sets it by hand');
select throws_ok($$ select set_founding_author('10000000-0000-4000-8000-0000000000d3', true) $$, 'P0001', 'not_managed', 'verified authors only');
select lives_ok($$ select set_founding_author('10000000-0000-4000-8000-0000000000d1', true), set_founding_author('10000000-0000-4000-8000-0000000000d2', true) $$, 'an admin gives the mark');
select is((select count(*)::int from admin_log where action = 'founding_given' and author_id = '10000000-0000-4000-8000-0000000000d1' and actor_id = auth.uid()), 1, 'on the record');
select revoke_author_access('10000000-0000-4000-8000-0000000000d2', 'Test');
select is((select is_founding from authors where id = '10000000-0000-4000-8000-0000000000d2'), false, 'it goes with the author''s access');

-- Addresses ----------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '{}', true);
insert into author_promo_visits_daily (author_id, visits) values ('10000000-0000-4000-8000-0000000000d3', 3);
-- The claimed page is the duplicate, then the duplicate of that one.
select merge_authors('10000000-0000-4000-8000-0000000000d3', '10000000-0000-4000-8000-0000000000d1');
select merge_authors('10000000-0000-4000-8000-0000000000d4', '10000000-0000-4000-8000-0000000000d3');
select merge_works('20000000-0000-4000-8000-0000000000d4', '20000000-0000-4000-8000-0000000000d1');
select is((select slug || ' ' || is_founding || ' ' || is_verified from authors where id = '10000000-0000-4000-8000-0000000000d4'), 'grow-a-test true true', 'a merge keeps the page''s address and mark');
select pg_temp.be('');
select is((select string_agg(address, ',' order by address) from author_redirects where author_id = '10000000-0000-4000-8000-0000000000d4'),
  '10000000-0000-4000-8000-0000000000d1,10000000-0000-4000-8000-0000000000d3,grow-a-old', 'every earlier address leads to it');
select is(count_promo_visit('grow-a-old'), '10000000-0000-4000-8000-0000000000d4'::uuid, 'and counts from there');
select is((select work_id from work_redirects where old_id = '20000000-0000-4000-8000-0000000000d1'), '20000000-0000-4000-8000-0000000000d4'::uuid, 'the same for books');
select throws_ok($$ insert into author_redirects (address, author_id) values ('x', '10000000-0000-4000-8000-0000000000d2') $$, '42501', null, 'only a merge writes them');
reset role;
select is((select visits from author_promo_visits_daily where author_id = '10000000-0000-4000-8000-0000000000d4'), 6, 'visits add up');
select is((select author_id from author_referrals), '10000000-0000-4000-8000-0000000000d4'::uuid, 'new readers move across');
select is(author_slug_for('10000000-0000-4000-8000-0000000000d5'), 'grow-a-old-2', 'nobody else is given an old address');

select * from finish();
rollback;
