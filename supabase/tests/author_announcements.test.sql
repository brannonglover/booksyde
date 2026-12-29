-- Authors' updates and readers' inboxes: who may write, who hears, and never twice.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

-- a: author of A. b: author of B. c: admin. d: follows A. e: follows A, but wants no notices. f: neither.
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
select ('00000000-0000-4000-8000-0000000000c' || w)::uuid, 'posts_' || w || '@example.test', now(), json_build_object('username', 'posts_' || w)::jsonb
  from unnest(array['a', 'b', 'c', 'd', 'e', 'f']) w;
update profiles set role = 'admin' where id = '00000000-0000-4000-8000-0000000000cc';
insert into authors (id, name) values
  ('10000000-0000-4000-8000-0000000000c1', 'Posts A Test'),
  ('10000000-0000-4000-8000-0000000000c2', 'Posts B Test'),
  ('10000000-0000-4000-8000-0000000000c3', 'Posts A. Test');
insert into author_managers (author_id, user_id) values
  ('10000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000ca'),
  ('10000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000cb');
insert into author_profiles (author_id) values ('10000000-0000-4000-8000-0000000000c1'), ('10000000-0000-4000-8000-0000000000c2');
-- 1: A's, coming. 2: B's. 3: A's, filed twice. 4: A's, known of before anyone followed.
insert into works (id, title, release_date) values
  ('20000000-0000-4000-8000-0000000000c1', 'Coming A', current_date + 30),
  ('20000000-0000-4000-8000-0000000000c2', 'By B', null),
  ('20000000-0000-4000-8000-0000000000c3', 'Coming A, again', null),
  ('20000000-0000-4000-8000-0000000000c4', 'Old news', current_date + 40);
update works set upcoming_since = null where id = '20000000-0000-4000-8000-0000000000c4';
insert into work_contributors (work_id, author_id) values
  ('20000000-0000-4000-8000-0000000000c1', '10000000-0000-4000-8000-0000000000c1'),
  ('20000000-0000-4000-8000-0000000000c3', '10000000-0000-4000-8000-0000000000c1'),
  ('20000000-0000-4000-8000-0000000000c4', '10000000-0000-4000-8000-0000000000c1'),
  ('20000000-0000-4000-8000-0000000000c2', '10000000-0000-4000-8000-0000000000c2');
-- The author follows themself, too: they shouldn't hear from themself.
insert into author_follows (user_id, author_id, created_at)
select ('00000000-0000-4000-8000-0000000000c' || w)::uuid, '10000000-0000-4000-8000-0000000000c1', now() - interval '10 days'
  from unnest(array['a', 'd', 'e']) w;
update email_preferences set notify_author_updates = false, notify_author_releases = false where user_id = '00000000-0000-4000-8000-0000000000ce';

create function pg_temp.be(who text) returns void language sql as $$
  select set_config('role', case when who = '' then 'anon' else 'authenticated' end, true),
         set_config('request.jwt.claims', case when who = '' then '{}' else
           json_build_object('sub', '00000000-0000-4000-8000-0000000000c' || who, 'role', 'authenticated')::text end, true);
$$;
create function pg_temp.changed(q text) returns int language plpgsql as $$
declare n int; begin execute q; get diagnostics n = row_count; return n; end; $$;
create function pg_temp.post(t text) returns uuid language sql security definer as $$
  select id from public.author_announcements where title = t;
$$;
-- Every inbox, whoever's asking: "d author_update, …"
create function pg_temp.inboxes() returns text language sql security definer as $$
  select string_agg(right(p.username, 1) || ' ' || n.kind, ', ' order by p.username, n.kind)
    from public.notifications n join public.profiles p on p.id = n.user_id;
$$;

-- Writing ------------------------------------------------------------------------
select pg_temp.be('a');
select lives_ok($$ insert into author_announcements (author_id, kind, title, body, work_id) values ('10000000-0000-4000-8000-0000000000c1', 'cover_reveal', 'One', 'The cover', '20000000-0000-4000-8000-0000000000c1') $$, 'an author drafts an update');
select throws_ok($$ insert into author_announcements (author_id, body) values ('10000000-0000-4000-8000-0000000000c2', 'As B') $$, '42501', null, 'not as another author');
select throws_ok($$ insert into author_announcements (author_id, body, work_id) values ('10000000-0000-4000-8000-0000000000c1', 'x', '20000000-0000-4000-8000-0000000000c2') $$, '23514', 'not_their_book', 'or about another author''s book');
select throws_ok($$ insert into author_announcements (author_id, body, image_path) values ('10000000-0000-4000-8000-0000000000c1', 'x', '10000000-0000-4000-8000-0000000000c2/a.jpg') $$, '23514', 'not_their_picture', 'or with their picture');
select throws_ok($$ insert into author_announcements (author_id, body, link_url) values ('10000000-0000-4000-8000-0000000000c1', 'x', 'javascript:alert(1)') $$, '23514', null, 'web links only');
select throws_ok($$ insert into author_announcements (author_id, body, published_at) values ('10000000-0000-4000-8000-0000000000c1', 'x', now()) $$, '42501', null, 'publishing goes through the function');
select throws_ok($$ update author_announcements set published_at = now() $$, '42501', null, 'here too');
select pg_temp.be('b');
select is((select count(*)::int from author_announcements), 0, 'drafts are private');
select is(pg_temp.changed($$ update author_announcements set body = 'Sabotage' $$) + pg_temp.changed($$ delete from author_announcements $$), 0, 'nobody else can change or delete them');
select throws_ok($$ select publish_announcement(pg_temp.post('One')) $$, '42501', 'not_yours', 'or publish them');
select pg_temp.be('');
select throws_ok($$ select publish_announcement(pg_temp.post('One')) $$, '42501', null, 'visitors least of all');

-- Publishing -----------------------------------------------------------------------
select pg_temp.be('a');
select is(publish_announcement(pg_temp.post('One')), 1, 'publishing tells the followers who want to hear');
select is(pg_temp.inboxes(), 'd author_update', 'not the author, not one who opted out, not a stranger');
select throws_ok($$ select publish_announcement(pg_temp.post('One')) $$, 'P0001', 'already_published', 'once');
insert into author_announcements (author_id, title, body) values ('10000000-0000-4000-8000-0000000000c1', 'Two', 'x'), ('10000000-0000-4000-8000-0000000000c1', 'Three', 'x'), ('10000000-0000-4000-8000-0000000000c1', 'Four', 'x');
select is(publish_announcement(pg_temp.post('Two')), 0, 'the second that day goes to nobody''s inbox');
delete from author_announcements where title = 'Two';
select lives_ok($$ select publish_announcement(pg_temp.post('Three')) $$, 'a third');
select throws_ok($$ select publish_announcement(pg_temp.post('Four')) $$, 'P0001', 'too_many_today', 'a fourth waits, whatever was deleted');
select pg_temp.be('');
select is((select string_agg(title, ',' order by title) from author_announcements), 'One,Three', 'visitors see what is published');

-- Inbox and feed ---------------------------------------------------------------------
select pg_temp.be('d');
select is((select author_name || '/' || announcement_title || '/' || work_title from my_notifications()), 'Posts A Test/One/Coming A', 'the notice says who, what and which book');
select is(unread_notifications(), 1, 'and counts as unread');
select is((select string_agg(headline || ' ' || title, ',') from news_feed(50) where announcement_id is not null and work_id is not null), 'One Coming A', 'followers see it in the news');
select throws_ok($$ update notifications set user_id = '00000000-0000-4000-8000-0000000000cf' $$, '42501', null, 'only whether it''s read can change');
select is(pg_temp.changed($$ update notifications set read_at = now() where read_at is null $$), 1, 'it can be read');
select is(unread_notifications(), 0, 'then nothing is unread');
select throws_ok($$ select * from notification_details $$, '42501', null, 'the view behind it is closed');
select throws_ok($$ select * from unsent_notices() $$, '42501', null, 'and so are addresses');
select throws_ok($$ select send_due_notices() $$, '42501', null, 'and the daily job');
select pg_temp.be('f');
select is((select count(*)::int from news_feed(50) where announcement_id is not null), 0, 'strangers do not get it in their news');
select is((select count(*)::int from my_notifications()) + (select count(*)::int from notifications) + pg_temp.changed($$ update notifications set read_at = null $$), 0, 'or see or touch anyone''s inbox');
select pg_temp.be('a');
select is((select count(*)::int from notifications), 0, 'an author cannot see who was told');

-- Reports ------------------------------------------------------------------------------
select throws_ok($$ select report_announcement(pg_temp.post('One'), 'spam') $$, 'P0001', 'not_there', 'not your own');
select throws_ok($$ select moderate_announcement(pg_temp.post('One'), 'dismiss') $$, '42501', 'admins_only', 'authors do not moderate');
select pg_temp.be('f');
select throws_ok($$ select report_announcement(pg_temp.post('Four'), 'spam') $$, 'P0001', 'not_there', 'a draft cannot be reported');
select lives_ok($$ select report_announcement(pg_temp.post('One'), 'spam', 'Hm'), report_announcement(pg_temp.post('One'), 'spam') $$, 'a reader reports one, twice');
select is((select count(*)::int from announcement_reports), 0, 'reports are for admins');
select pg_temp.be('c');
select is((select count(*)::int from announcement_reports where resolved_at is null), 1, 'who see it once');
select throws_ok($$ select moderate_announcement(pg_temp.post('One'), 'hide', ' ') $$, 'P0001', 'message_needed', 'hiding needs a reason');
select lives_ok($$ select moderate_announcement(pg_temp.post('One'), 'hide', 'Not on') $$, 'hidden');
select is((select detail ->> 'body' from admin_log where action = 'announcement_hidden' and author_id = '10000000-0000-4000-8000-0000000000c1'), 'The cover', 'and logged, words and all');
select is((select count(*)::int from announcement_reports where resolved_at is null), 0, 'which settles the report');
select pg_temp.be('d');
select is((select count(*)::int from my_notifications()) + (select count(*)::int from news_feed(50) where headline = 'One') + (select count(*)::int from author_announcements where title = 'One'), 0, 'it is gone from inbox, news and page');
select pg_temp.be('a');
select is((select hidden_reason from author_announcements where title = 'One'), 'Not on', 'the author sees why');
select throws_ok($$ update author_announcements set hidden_at = null $$, '42501', null, 'and cannot put it back');
select pg_temp.be('c');
select lives_ok($$ select moderate_announcement(pg_temp.post('One'), 'restore') $$, 'an admin can');
select pg_temp.be('d');
select is((select count(*)::int from my_notifications()), 1, 'and it returns');

-- Reminders and the daily job ----------------------------------------------------------
select pg_temp.be('f');
select lives_ok($$ insert into release_reminders (work_id) values ('20000000-0000-4000-8000-0000000000c1') $$, 'anyone may ask about a book to come');
select throws_ok($$ insert into release_reminders (work_id) values ('20000000-0000-4000-8000-0000000000c2') $$, '42501', null, 'not one that is out');
select throws_ok($$ insert into release_reminders (user_id, work_id) values ('00000000-0000-4000-8000-0000000000cd', '20000000-0000-4000-8000-0000000000c4') $$, '42501', null, 'or for someone else');
select pg_temp.be('e');
select is((select count(*)::int from release_reminders), 0, 'reminders are private');
reset role;
-- This file's own books only: the seed's might be due too.
create function pg_temp.told() returns text language sql as $$
  select string_agg(right(p.username, 1) || ' ' || n.kind || ' ' || w.title, ', ' order by p.username, n.kind, w.title)
    from notifications n join profiles p on p.id = n.user_id join works w on w.id = n.work_id
   where p.username like 'posts\__' and n.kind <> 'author_update';
$$;
select send_due_notices();
select is(pg_temp.told(), null, 'nothing due: the author told them of one, and the other is old news');
insert into works (id, title, release_date) values ('20000000-0000-4000-8000-0000000000c5', 'Just announced', current_date + 90);
insert into work_contributors (work_id, author_id) values ('20000000-0000-4000-8000-0000000000c5', '10000000-0000-4000-8000-0000000000c1');
select send_due_notices(), send_due_notices();
select is(pg_temp.told(), 'd upcoming_book Just announced', 'a new book to come, once, to those who want to hear');
-- The day comes. d follows and has asked as well; f has only asked.
insert into release_reminders (user_id, work_id) values ('00000000-0000-4000-8000-0000000000cd', '20000000-0000-4000-8000-0000000000c1');
update works set release_date = current_date where id = '20000000-0000-4000-8000-0000000000c1';
select send_due_notices(), send_due_notices();
select is(pg_temp.told(), 'd upcoming_book Just announced, d release_reminder Coming A, f release_reminder Coming A', 'one notice each on the day, the one they asked for');
update works set release_date = current_date - 1 where id = '20000000-0000-4000-8000-0000000000c1';
select send_due_notices();
select is((select count(*)::int from notifications where work_id = '20000000-0000-4000-8000-0000000000c1' and event_key like 'out:%'), 2, 'a date corrected backwards is not news');
-- Told a week ago, then put back to today.
update notifications set created_at = now() - interval '7 days', event_key = 'out:20000000-0000-4000-8000-0000000000c1:' || (current_date - 7)
 where work_id = '20000000-0000-4000-8000-0000000000c1' and event_key like 'out:%';
update works set release_date = current_date where id = '20000000-0000-4000-8000-0000000000c1';
select send_due_notices();
select is((select count(*)::int from notifications where work_id = '20000000-0000-4000-8000-0000000000c1' and event_key like 'out:%'), 4, 'a date put back is, when it comes');

-- Email --------------------------------------------------------------------------------
select is((select string_agg(username || ' ' || kind, ',' order by username) from unsent_notices() where username like 'posts\__'), 'posts_d release_reminder,posts_f release_reminder', 'reminders are emailed; news is not unless asked for');
update email_preferences set email_author_news = true, email_reminders = false where user_id = '00000000-0000-4000-8000-0000000000cd';
select is((select string_agg(kind::text, ',') from unsent_notices() where username = 'posts_d'), 'upcoming_book', 'as each reader chose, without what they have read');
select ok(unsubscribe_notices((select unsubscribe_token from email_preferences where user_id = '00000000-0000-4000-8000-0000000000cd')), 'the link in the email works');
select is((select count(*)::int from unsent_notices() where username = 'posts_d'), 0, 'and stops them');
select ok((select monthly_picks from email_preferences where user_id = '00000000-0000-4000-8000-0000000000cd'), 'leaving the monthly letter alone');

-- Merging --------------------------------------------------------------------------------
insert into release_reminders (user_id, work_id) values ('00000000-0000-4000-8000-0000000000cd', '20000000-0000-4000-8000-0000000000c3');
select lives_ok($$ select merge_works('20000000-0000-4000-8000-0000000000c3', '20000000-0000-4000-8000-0000000000c1') $$, 'books merge');
select is((select count(*)::int from release_reminders where work_id = '20000000-0000-4000-8000-0000000000c3')
  || ' ' || (select count(*) from notifications where event_key like 'out:20000000-0000-4000-8000-0000000000c3:%')
  || ' ' || (select work_id = '20000000-0000-4000-8000-0000000000c3' from author_announcements where title = 'One'), '2 4 true', 'keeping reminders, notices and updates');
select lives_ok($$ select merge_authors('10000000-0000-4000-8000-0000000000c3', '10000000-0000-4000-8000-0000000000c1') $$, 'authors merge');
select is((select count(*)::int from author_announcements where author_id = '10000000-0000-4000-8000-0000000000c3'), 3, 'and their updates move with the page');

-- The badge goes, and so do the updates -----------------------------------------------------
delete from author_managers where author_id = '10000000-0000-4000-8000-0000000000c3';
select pg_temp.be('d');
select is((select count(*)::int from author_announcements) + (select count(*)::int from my_notifications() where kind = 'author_update') + (select count(*)::int from news_feed(50) where announcement_id is not null), 0, 'updates show only while someone verified stands behind them');

select * from finish();
rollback;
