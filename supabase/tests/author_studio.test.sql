-- Who may do what with an author's page. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', 'ann@example.test', '{"username": "ann_test"}'),
  ('00000000-0000-4000-8000-00000000000b', 'bob@example.test', '{"username": "bob_test"}'),
  ('00000000-0000-4000-8000-00000000000c', 'admin@example.test', '{"username": "admin_test"}'),
  ('00000000-0000-4000-8000-00000000000d', 'librarian@example.test', '{"username": "librarian_test"}');
update profiles set role = 'admin' where id = '00000000-0000-4000-8000-00000000000c';
update profiles set role = 'librarian' where id = '00000000-0000-4000-8000-00000000000d';
insert into authors (id, name, bio) values
  ('10000000-0000-4000-8000-000000000001', 'Zoë O''Neill-Test', 'Catalogue bio'),
  ('10000000-0000-4000-8000-000000000002', 'Zoe ONeill Test', null),
  ('10000000-0000-4000-8000-000000000003', 'Someone Else Test', null);
insert into works (id, title) values
  ('20000000-0000-4000-8000-000000000001', 'Hers'),
  ('20000000-0000-4000-8000-000000000002', 'Not hers'),
  ('20000000-0000-4000-8000-000000000003', 'Hers, filed twice');
insert into work_contributors (work_id, author_id) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003');
insert into author_follows (user_id, author_id) values
  ('00000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-000000000001');

create function pg_temp.be(who text) returns void language sql as $$
  select set_config('role', case when who = '' then 'anon' else 'authenticated' end, true),
         set_config('request.jwt.claims', case when who = '' then '{}' else
           json_build_object('sub', '00000000-0000-4000-8000-00000000000' || who, 'role', 'authenticated')::text end, true);
$$;
create function pg_temp.claim_of(who text) returns uuid language sql security definer as $$
  select id from public.author_claims where user_id = ('00000000-0000-4000-8000-00000000000' || who)::uuid
   order by (status in ('pending', 'needs_info')) desc, created_at desc limit 1;
$$;

create function pg_temp.changed(q text) returns int language plpgsql as $$
declare n int; begin execute q; get diagnostics n = row_count; return n; end; $$;

-- Claiming ------------------------------------------------------------------
select pg_temp.be('');
select throws_ok($$ select submit_author_claim('10000000-0000-4000-8000-000000000001', p_website => 'https://a.test') $$, '42501', null, 'signed out: no claiming');
select pg_temp.be('a');
select throws_ok($$ select submit_author_claim('10000000-0000-4000-8000-000000000001') $$, 'P0001', 'no_evidence', 'a claim needs something to go on');
select lives_ok($$ select submit_author_claim('10000000-0000-4000-8000-000000000001', p_website => 'https://zoe.test') $$, 'a reader claims');
select throws_ok($$ select submit_author_claim('10000000-0000-4000-8000-000000000001', p_website => 'https://zoe.test') $$, 'P0001', 'already_claimed', 'not twice at once');
select throws_ok($$ insert into author_claims (user_id, author_id, status) values (auth.uid(), '10000000-0000-4000-8000-000000000003', 'approved') $$, '42501', null, 'no writing claims directly');
select throws_ok($$ insert into author_managers (author_id, user_id) values ('10000000-0000-4000-8000-000000000001', auth.uid()) $$, '42501', null, 'no making yourself a manager');
select throws_ok($$ select review_author_claim(pg_temp.claim_of('a'), 'approve') $$, '42501', 'admins_only', 'no approving your own');
select pg_temp.be('d');
select throws_ok($$ select review_author_claim(pg_temp.claim_of('a'), 'approve') $$, '42501', 'admins_only', 'librarians do not approve');
select throws_ok($$ update authors set is_verified = true where id = '10000000-0000-4000-8000-000000000001' $$, '42501', null, 'librarians cannot hand out the badge');
select lives_ok($$ update authors set bio = 'Catalogue bio.' where id = '10000000-0000-4000-8000-000000000001' $$, 'librarians still edit the catalogue');

-- A second claimant: private to each, visible to admins ----------------------
select pg_temp.be('b');
select lives_ok($$ select submit_author_claim('10000000-0000-4000-8000-000000000001', p_details => 'It is me') $$, 'someone else may dispute it');
select is((select count(*)::int from author_claims), 1, 'readers see only their own claim');
select pg_temp.be('');
select throws_ok($$ select count(*) from author_claims $$, '42501', null, 'visitors see no claims');
select pg_temp.be('c');
select is((select count(*)::int from author_claims), 2, 'admins see both');

-- Asking, answering, approving ------------------------------------------------
select throws_ok($$ select review_author_claim(pg_temp.claim_of('a'), 'ask') $$, 'P0001', 'message_needed', 'asking needs a question');
select lives_ok($$ select review_author_claim(pg_temp.claim_of('a'), 'ask', 'Which publisher?') $$, 'admin asks');
select pg_temp.be('b');
select throws_ok($$ select answer_author_claim(pg_temp.claim_of('a'), 'Me!') $$, 'P0001', 'not_waiting', 'only the claimant answers');
select pg_temp.be('a');
select lives_ok($$ select answer_author_claim(pg_temp.claim_of('a'), 'Tor') $$, 'claimant answers');
select is((select status::text from author_claims), 'pending', 'and it is back in the queue');
select pg_temp.be('c');
select lives_ok($$ select review_author_claim(pg_temp.claim_of('a'), 'approve') $$, 'admin approves');
select is((select slug from authors where id = '10000000-0000-4000-8000-000000000001'), 'zoe-oneill-test', 'a readable address');
select ok((select is_verified from authors where id = '10000000-0000-4000-8000-000000000001'), 'and the badge');
select is((select followers_count from authors where id = '10000000-0000-4000-8000-000000000001'), 1, 'followers stay');

-- Editing ---------------------------------------------------------------------
select pg_temp.be('a');
select is(pg_temp.changed($$ update author_profiles set bio = 'My own words', featured_work_id = '20000000-0000-4000-8000-000000000003'
  where author_id = '10000000-0000-4000-8000-000000000001' $$), 1, 'the author edits their page');
select throws_ok($$ update author_profiles set featured_work_id = '20000000-0000-4000-8000-000000000002' $$, '23514', null, 'only their own book is featured');
select throws_ok($$ update author_profiles set website_url = 'javascript:alert(1)' $$, '23514', null, 'web links only');
select throws_ok($$ update author_profiles set socials = '{"x": "javascript:alert(1)"}' $$, '23514', null, 'social links too');
select throws_ok($$ update author_profiles set photo_path = 'https://evil.test/a.jpg' $$, '23514', null, 'only pictures we hold');
select throws_ok($$ update author_profiles set author_id = '10000000-0000-4000-8000-000000000003' $$, '42501', null, 'no moving the page to another author');
select is(pg_temp.changed($$ update authors set name = 'Nope' where id = '10000000-0000-4000-8000-000000000001' $$), 0, 'the catalogue row stays the catalogue''s');
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('author-media', '10000000-0000-4000-8000-000000000001/a.jpg') $$, 'uploads to their own folder');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('author-media', '10000000-0000-4000-8000-000000000003/a.jpg') $$, '42501', null, 'but not another author''s');
select pg_temp.be('b');
select is(pg_temp.changed($$ update author_profiles set bio = 'Hacked' where author_id = '10000000-0000-4000-8000-000000000001' $$), 0, 'another reader cannot edit it');
select is((select count(*)::int from author_managers), 0, 'or find out who is behind it');
select is((select count(*)::int from admin_log), 0, 'or read the log');

-- Pen names: one reader, two authors, never a third ------------------------------
select pg_temp.be('a');
select lives_ok($$ select submit_author_claim('10000000-0000-4000-8000-000000000002', p_website => 'https://zoe.test') $$, 'claims a pen name');
select pg_temp.be('c');
select lives_ok($$ select review_author_claim(pg_temp.claim_of('a'), 'approve') $$, 'approved');
select is((select slug from authors where id = '10000000-0000-4000-8000-000000000002'), 'zoe-oneill-test-2', 'a taken address gets a number');
select pg_temp.be('a');
select is(pg_temp.changed($$ update author_profiles set newsletter_url = 'https://zoe.test/news' $$), 2, 'edits both and only both');
select is((select count(*)::int from author_managers), 2, 'and manages two');

-- The dispute ----------------------------------------------------------------
select pg_temp.be('c');
select throws_ok($$ select review_author_claim(pg_temp.claim_of('b'), 'approve') $$, 'P0001', 'already_managed', 'an owned author is not handed over by accident');
select lives_ok($$ select review_author_claim(pg_temp.claim_of('b'), 'approve', p_transfer => true) $$, 'unless the admin means it');
select is((select bio from author_profiles where author_id = '10000000-0000-4000-8000-000000000001'), null, 'the last owner''s words are not handed on');
select pg_temp.be('a');
select is((select count(*)::int from author_managers), 1, 'the first owner is out of that one');
select is((select count(*)::int from author_claims where status = 'revoked'), 1, 'and can see why');

-- Revoking ---------------------------------------------------------------------
select pg_temp.be('b');
select lives_ok($$ update author_profiles set bio = 'Bob''s words' where author_id = '10000000-0000-4000-8000-000000000001' $$, 'the new owner edits');
select throws_ok($$ select revoke_author_access('10000000-0000-4000-8000-000000000002', 'mine') $$, '42501', 'admins_only', 'only admins revoke');
select pg_temp.be('c');
select lives_ok($$ select revoke_author_access('10000000-0000-4000-8000-000000000001', 'Not them') $$, 'admin revokes');
select ok((select not is_verified from authors where id = '10000000-0000-4000-8000-000000000001'), 'the badge goes');
select is((select count(*)::int from admin_log where actor_id = auth.uid()), 5, 'every decision is logged');
select pg_temp.be('');
select is((select count(*)::int from author_profiles where author_id = '10000000-0000-4000-8000-000000000001'), 0, 'and their words are hidden');
select is((select count(*)::int from author_profiles where author_id = '10000000-0000-4000-8000-000000000002'), 1, 'visitors see verified pages');

-- An author we don't have -------------------------------------------------------
select pg_temp.be('b');
select lives_ok($$ select submit_author_claim(p_name => 'Brand New Test', p_details => 'Debut') $$, 'asks for a new author');
select pg_temp.be('c');
select lives_ok($$ select review_author_claim(pg_temp.claim_of('b'), 'approve') $$, 'approved');
select ok((select is_verified and slug = 'brand-new-test' from authors where name = 'Brand New Test'), 'added, verified and addressed');

-- Merging duplicates, and leaving -------------------------------------------------
reset role;
select throws_ok($$ select merge_authors((select id from authors where name = 'Brand New Test'), '10000000-0000-4000-8000-000000000002') $$, 'P0001', null, 'two claimed authors do not merge');
select lives_ok($$ select merge_authors('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002') $$, 'a claimed duplicate merges');
select is((select a.is_verified::text || ' ' || a.slug || ' ' || p.newsletter_url from authors a join author_profiles p on p.author_id = a.id
  where a.id = '10000000-0000-4000-8000-000000000001'), 'true zoe-oneill-test-2 https://zoe.test/news', 'and its page comes along');
update author_profiles set featured_work_id = '20000000-0000-4000-8000-000000000003' where author_id = '10000000-0000-4000-8000-000000000001';
select merge_works('20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000003');
select is((select featured_work_id from author_profiles where author_id = '10000000-0000-4000-8000-000000000001'), '20000000-0000-4000-8000-000000000001'::uuid, 'a featured book survives a merge');
delete from auth.users where id = '00000000-0000-4000-8000-00000000000a';
select ok((select not is_verified from authors where id = '10000000-0000-4000-8000-000000000001'), 'deleting an account takes the badge down');

select * from finish();
rollback;
