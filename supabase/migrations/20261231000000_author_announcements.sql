-- Author Studio, part three: authors post updates, and readers get an inbox.
--
-- - author_announcements: short updates from a verified author, drafted and then
--   published. Shown on their page and, for two weeks, in "This week in books"
--   to readers who follow or shelve them.
-- - announcement_reports, moderate_announcement(): readers report, admins hide.
-- - notifications: each reader's own inbox. One row per reader per event
--   (event_key), worded when it's read, so a moved date or an edited update is
--   never out of date.
-- - release_reminders: "tell me when it's out". They hold the book, not a day,
--   so they follow the book's date wherever it moves.
-- - email_preferences gains what goes in the inbox and what's also emailed.
-- - send_due_notices(): the daily job (/api/cron/notices).
--
-- Limits: an author publishes at most three updates in 24 hours, and only the
-- first of them goes to followers' inboxes.

-- -----------------------------------------------------------------------------
-- Updates from authors
-- -----------------------------------------------------------------------------
create type public.announcement_kind as enum
  ('update', 'new_book', 'cover_reveal', 'release_date', 'writing', 'event', 'promotion');

-- Hangs off the author's page, like their links: it goes when the page is
-- cleared and moves when the author is merged.
create table public.author_announcements (
  id            uuid primary key default gen_random_uuid(),
  author_id     uuid not null references public.author_profiles (author_id) on delete cascade on update cascade,
  kind          public.announcement_kind not null default 'update',
  title         text check (char_length(btrim(title)) between 1 and 120),
  body          text not null check (char_length(btrim(body)) between 1 and 3000),
  -- In the author-media bucket.
  image_path    text check (image_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]+\.(jpg|png|webp)$'),
  work_id       uuid references public.works (id) on delete set null,
  link_url      text check (char_length(link_url) <= 500 and link_url ~ '^https://[^\s<>"]{3,}$'),
  -- Null while it's a draft. Set only by publish_announcement().
  published_at  timestamptz,
  -- Set only by moderate_announcement(). The author sees why.
  hidden_at     timestamptz,
  hidden_reason text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index author_announcements_author_idx on public.author_announcements (author_id, published_at desc);
create index author_announcements_work_idx on public.author_announcements (work_id) where work_id is not null;

create trigger author_announcements_updated_at before update on public.author_announcements
  for each row execute function public.set_updated_at();

-- Checked only when they change, so an update outlives a merge or a corrected credit.
create function public.check_announcement()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.work_id is not null and (tg_op = 'INSERT' or new.work_id is distinct from old.work_id)
     and not public.is_credited(new.author_id, new.work_id) then
    raise exception 'not_their_book' using errcode = '23514';
  end if;
  if new.image_path is not null and (tg_op = 'INSERT' or new.image_path is distinct from old.image_path)
     and split_part(new.image_path, '/', 1) <> new.author_id::text then
    raise exception 'not_their_picture' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger author_announcements_check before insert or update of work_id, image_path on public.author_announcements
  for each row execute function public.check_announcement();

alter table public.author_announcements enable row level security;
create policy "Published updates are public" on public.author_announcements
  for select using (
    (published_at is not null and hidden_at is null
     and exists (select 1 from public.authors a where a.id = author_id and a.is_verified))
    or public.is_author_manager(author_id)
    or (published_at is not null and (select public.is_admin()))
  );
create policy "Authors write their own updates" on public.author_announcements
  for insert to authenticated with check (public.is_author_manager(author_id));
create policy "Authors edit their own updates" on public.author_announcements
  for update to authenticated using (public.is_author_manager(author_id)) with check (public.is_author_manager(author_id));
create policy "Authors delete their own updates" on public.author_announcements
  for delete to authenticated using (public.is_author_manager(author_id));
revoke all on public.author_announcements from anon, authenticated;
grant select on public.author_announcements to anon, authenticated;
grant insert (author_id, kind, title, body, image_path, work_id, link_url),
      update (kind, title, body, image_path, work_id, link_url),
      delete on public.author_announcements to authenticated;

-- When each author published, kept apart from the updates themselves so that
-- deleting one doesn't buy another.
create table public.announcement_posts (
  author_id uuid not null references public.authors (id) on delete cascade,
  posted_at timestamptz not null default now(),
  -- Whether this one went to followers' inboxes.
  told      boolean not null
);
create index announcement_posts_author_idx on public.announcement_posts (author_id, posted_at desc);
alter table public.announcement_posts enable row level security;
revoke all on public.announcement_posts from anon, authenticated;

-- In the feed as a story of its own kind. Not used in this file outside
-- plpgsql: a new enum value can't be until the migration has committed.
alter type public.news_kind add value if not exists 'announcement';
alter table public.news_items
  add column announcement_id uuid references public.author_announcements (id) on delete cascade;
create index news_items_announcement_idx on public.news_items (announcement_id) where announcement_id is not null;

-- -----------------------------------------------------------------------------
-- Reports
-- -----------------------------------------------------------------------------
create table public.announcement_reports (
  announcement_id uuid not null references public.author_announcements (id) on delete cascade,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  reason          text not null check (reason in ('spam', 'misleading', 'offensive', 'other')),
  note            text check (char_length(note) <= 1000),
  created_at      timestamptz not null default now(),
  resolved_at     timestamptz,
  primary key (announcement_id, user_id)
);
create index announcement_reports_open_idx on public.announcement_reports (created_at) where resolved_at is null;
create index announcement_reports_user_idx on public.announcement_reports (user_id);
alter table public.announcement_reports enable row level security;
create policy "Admins read reports" on public.announcement_reports
  for select to authenticated using ((select public.is_admin()));
revoke all on public.announcement_reports from anon, authenticated;
grant select on public.announcement_reports to authenticated;

create function public.report_announcement(p_announcement uuid, p_reason text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'signed_out' using errcode = '42501';
  end if;
  perform 1 from public.author_announcements a
    where a.id = p_announcement and a.published_at is not null and a.hidden_at is null
      and not public.is_author_manager(a.author_id);
  if not found then
    raise exception 'not_there';
  end if;
  if (select count(*) from public.announcement_reports r
       where r.user_id = v_user and r.created_at > now() - interval '1 day') >= 20 then
    raise exception 'too_many_reports';
  end if;
  insert into public.announcement_reports (announcement_id, user_id, reason, note)
  values (p_announcement, v_user, p_reason, nullif(btrim(p_note), ''))
  on conflict do nothing;
end;
$$;

-- -----------------------------------------------------------------------------
-- The inbox
-- -----------------------------------------------------------------------------
create type public.notification_kind as enum ('author_update', 'upcoming_book', 'author_release', 'release_reminder');

create table public.notifications (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  kind            public.notification_kind not null,
  author_id       uuid references public.authors (id) on delete cascade,
  work_id         uuid references public.works (id) on delete cascade,
  announcement_id uuid references public.author_announcements (id) on delete cascade,
  -- What happened ("update:…", "upcoming:…", "out:<book>:<day>"): nobody hears of it twice.
  event_key       text not null,
  created_at      timestamptz not null default now(),
  read_at         timestamptz,
  emailed_at      timestamptz,
  unique (user_id, event_key),
  check (case kind when 'author_update' then announcement_id is not null else work_id is not null end)
);
create index notifications_inbox_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;
create index notifications_unsent_idx on public.notifications (created_at) where emailed_at is null;
create index notifications_work_idx on public.notifications (work_id);
create index notifications_author_idx on public.notifications (author_id);
create index notifications_announcement_idx on public.notifications (announcement_id) where announcement_id is not null;

alter table public.notifications enable row level security;
create policy "Read your own notifications" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Mark your own notifications read" on public.notifications
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.notifications from anon, authenticated;
grant select, update (read_at) on public.notifications to authenticated;

-- An update moved to another book takes its story and notices along.
create function public.move_announcement_book()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.news_items n set work_id = new.work_id where n.announcement_id = new.id;
  update public.notifications n set work_id = new.work_id where n.announcement_id = new.id;
  return null;
end;
$$;
create trigger author_announcements_move_book after update of work_id on public.author_announcements
  for each row when (new.published_at is not null and new.work_id is distinct from old.work_id)
  execute function public.move_announcement_book();

-- What each reader hears about. The inbox is on until they say otherwise;
-- email only for what they asked for by hand.
alter table public.email_preferences
  add column notify_author_updates  boolean not null default true,
  add column notify_author_releases boolean not null default true,
  add column email_author_news      boolean not null default false,
  add column email_reminders        boolean not null default true;
grant update (notify_author_updates, notify_author_releases, email_author_news, email_reminders)
  on public.email_preferences to authenticated;

create table public.release_reminders (
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  work_id    uuid not null references public.works (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, work_id)
);
create index release_reminders_work_idx on public.release_reminders (work_id);
alter table public.release_reminders enable row level security;
create policy "See your own reminders" on public.release_reminders
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Ask about books still to come" on public.release_reminders
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.works w where w.id = work_id and w.release_date > current_date));
create policy "Drop your own reminders" on public.release_reminders
  for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.release_reminders from anon, authenticated;
grant select, delete, insert (user_id, work_id) on public.release_reminders to authenticated;

-- When we first learned a book was on its way. Null for the ones we knew about
-- before this, so nobody's inbox opens with a year of old news.
alter table public.works add column upcoming_since timestamptz;
create function public.note_upcoming()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or old.release_date is null or old.release_date <= current_date then
    new.upcoming_since := now();
  end if;
  return new;
end;
$$;
create trigger works_note_upcoming before insert or update of release_date on public.works
  for each row when (new.release_date > current_date) execute function public.note_upcoming();

-- Notices with what they're about, leaving out updates since taken down.
-- Not for readers: my_notifications() below shows each their own.
create view public.notification_details with (security_invoker = true) as
  select n.id, n.user_id, n.kind, n.created_at, n.read_at, n.emailed_at,
         n.author_id, au.name as author_name, coalesce(au.is_verified, false) as author_verified,
         w.id as work_id, w.title as work_title, w.cover_url, w.cover_color, w.release_date, w.release_confirmed,
         a.id as announcement_id, a.kind as announcement_kind, a.title as announcement_title,
         left(regexp_replace(btrim(a.body), '\s+', ' ', 'g'), 200) as announcement_text
    from public.notifications n
    left join public.authors au on au.id = n.author_id
    left join public.author_announcements a on a.id = n.announcement_id
    left join public.works w on w.id = coalesce(n.work_id, a.work_id)
   where n.announcement_id is null or (a.published_at is not null and a.hidden_at is null and au.is_verified);
revoke all on public.notification_details from anon, authenticated;

/* The caller's inbox, newest first. Paged by count, not by time: the daily job's notices share a moment. */
create function public.my_notifications(max_results integer default 30, skip integer default 0)
returns table (
  id uuid, kind public.notification_kind, created_at timestamptz, read_at timestamptz,
  author_id uuid, author_name text, author_verified boolean,
  work_id uuid, work_title text, cover_url text, cover_color text, release_date date, release_confirmed boolean,
  announcement_id uuid, announcement_kind public.announcement_kind, announcement_title text, announcement_text text
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.kind, d.created_at, d.read_at, d.author_id, d.author_name, d.author_verified,
         d.work_id, d.work_title, d.cover_url, d.cover_color, d.release_date, d.release_confirmed,
         d.announcement_id, d.announcement_kind, d.announcement_title, d.announcement_text
    from public.notification_details d
   where d.user_id = (select auth.uid())
   order by d.created_at desc, d.id
   limit least(greatest(max_results, 1), 100) offset greatest(skip, 0);
$$;

create function public.unread_notifications()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.notification_details d where d.user_id = (select auth.uid()) and d.read_at is null;
$$;

-- -----------------------------------------------------------------------------
-- Publishing, and taking down
-- -----------------------------------------------------------------------------
/* Publishes a draft. Returns how many followers' inboxes it went to. */
create function public.publish_announcement(p_announcement uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.author_announcements;
  v_tell boolean;
  v_told integer := 0;
begin
  select * into a from public.author_announcements x where x.id = p_announcement for update;
  if not found or not public.is_author_manager(a.author_id) then
    raise exception 'not_yours' using errcode = '42501';
  end if;
  if a.published_at is not null then
    raise exception 'already_published';
  end if;
  -- One at a time per author, so the counts below hold.
  perform pg_advisory_xact_lock(hashtextextended('announce:' || a.author_id::text, 0));
  if (select count(*) from public.announcement_posts p
       where p.author_id = a.author_id and p.posted_at > now() - interval '1 day') >= 3 then
    raise exception 'too_many_today';
  end if;
  v_tell := not exists (select 1 from public.announcement_posts p
                         where p.author_id = a.author_id and p.told and p.posted_at > now() - interval '1 day');

  update public.author_announcements x set published_at = now() where x.id = a.id;
  insert into public.announcement_posts (author_id, told) values (a.author_id, v_tell);
  -- Its words are read from the update itself (news_feed), so these are only a fallback.
  insert into public.news_items (kind, key, headline, label, author_name, author_id, work_id, announcement_id, weight, expires_at)
  select 'announcement', 'announcement:' || a.id, 'An update', 'From the author', au.name, au.id, a.work_id, a.id, 65, now() + interval '14 days'
    from public.authors au where au.id = a.author_id;

  if v_tell then
    insert into public.notifications (user_id, kind, author_id, work_id, announcement_id, event_key)
    select f.user_id, 'author_update', a.author_id, a.work_id, a.id, 'update:' || a.id
      from public.author_follows f
      join public.email_preferences p on p.user_id = f.user_id and p.notify_author_updates
     where f.author_id = a.author_id
       and not exists (select 1 from public.author_managers m where m.author_id = a.author_id and m.user_id = f.user_id)
    on conflict do nothing;
    get diagnostics v_told = row_count;
  end if;
  return v_told;
end;
$$;

/*
 * An admin's decision on an update: 'hide' (p_reason goes to the author),
 * 'restore', or 'dismiss' (leave it up). Returns its author.
 */
create function public.moderate_announcement(p_announcement uuid, p_decision text, p_reason text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.author_announcements;
  v_reason text := nullif(btrim(p_reason), '');
begin
  if not public.is_admin() then
    raise exception 'admins_only' using errcode = '42501';
  end if;
  select * into a from public.author_announcements x where x.id = p_announcement and x.published_at is not null for update;
  if not found then
    raise exception 'not_there';
  end if;
  if p_decision = 'hide' then
    if v_reason is null then
      raise exception 'message_needed';
    end if;
    update public.author_announcements x set hidden_at = now(), hidden_reason = v_reason where x.id = a.id;
  elsif p_decision = 'restore' then
    update public.author_announcements x set hidden_at = null, hidden_reason = null where x.id = a.id;
  elsif p_decision is distinct from 'dismiss' then
    raise exception 'unknown_decision';
  end if;
  update public.announcement_reports r set resolved_at = now() where r.announcement_id = a.id and r.resolved_at is null;
  -- With its words, in case the author deletes it.
  insert into public.admin_log (actor_id, action, author_id, detail)
  values (auth.uid(), case p_decision when 'hide' then 'announcement_hidden' when 'restore' then 'announcement_restored' else 'announcement_kept' end,
          a.author_id, jsonb_strip_nulls(jsonb_build_object('announcement_id', a.id, 'title', a.title, 'body', a.body, 'message', v_reason)));
  return a.author_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- The daily job
-- -----------------------------------------------------------------------------
/*
 * Fills inboxes with what's due: books out today that readers asked about or
 * whose author they follow, and followed authors' newly announced books.
 * Running it again the same day adds nothing.
 *
 * A book's date can move. "Already told" means told on or after the date it
 * has now, so a day's correction backwards is quiet, while a book put back a
 * month is news again when it comes.
 */
create function public.send_due_notices()
returns table (reminders integer, releases integer, upcoming integer)
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, kind, author_id, work_id, event_key)
  select r.user_id, 'release_reminder',
         (select wc.author_id from public.work_contributors wc where wc.work_id = w.id and wc.role = 'author' order by wc.position limit 1),
         w.id, 'out:' || w.id || ':' || w.release_date
    from public.release_reminders r
    join public.works w on w.id = r.work_id
   where w.release_date between current_date - 3 and current_date
     and not exists (select 1 from public.notifications n
                      where n.user_id = r.user_id and n.work_id = w.id and n.event_key like 'out:%' and n.created_at::date >= w.release_date)
  on conflict do nothing;
  get diagnostics reminders = row_count;

  -- At most two an author a day, so a backlist reissued at once isn't a flood.
  insert into public.notifications (user_id, kind, author_id, work_id, event_key)
  select d.user_id, 'author_release', d.author_id, d.work_id, 'out:' || d.work_id || ':' || d.release_date
    from (
      select f.user_id, f.author_id, w.id as work_id, w.release_date,
             row_number() over (partition by f.user_id, f.author_id order by w.shelved_count desc, w.id) as turn
        from public.author_follows f
        join public.email_preferences p on p.user_id = f.user_id and p.notify_author_releases
        join public.work_contributors wc on wc.author_id = f.author_id and wc.role = 'author'
        join public.works w on w.id = wc.work_id
       where w.release_date between current_date - 3 and current_date
         and f.created_at::date <= w.release_date
         and not exists (select 1 from public.author_managers m where m.author_id = f.author_id and m.user_id = f.user_id)
         and not exists (select 1 from public.notifications n
                          where n.user_id = f.user_id and n.work_id = w.id and n.event_key like 'out:%' and n.created_at::date >= w.release_date)
    ) d
   where d.turn <= 2
  on conflict do nothing;
  get diagnostics releases = row_count;

  insert into public.notifications (user_id, kind, author_id, work_id, event_key)
  select d.user_id, 'upcoming_book', d.author_id, d.work_id, 'upcoming:' || d.work_id
    from (
      select f.user_id, f.author_id, w.id as work_id,
             row_number() over (partition by f.user_id, f.author_id order by w.release_date, w.id) as turn
        from public.author_follows f
        join public.email_preferences p on p.user_id = f.user_id and p.notify_author_releases
        join public.work_contributors wc on wc.author_id = f.author_id and wc.role = 'author'
        join public.works w on w.id = wc.work_id
       where w.release_date > current_date
         and w.upcoming_since > now() - interval '3 days'
         and f.created_at < w.upcoming_since
         and not exists (select 1 from public.author_managers m where m.author_id = f.author_id and m.user_id = f.user_id)
         and not exists (select 1 from public.release_reminders r where r.user_id = f.user_id and r.work_id = w.id)
         -- Told already, or the author said so themselves.
         and not exists (select 1 from public.notifications n
                          where n.user_id = f.user_id and n.work_id = w.id and n.kind in ('upcoming_book', 'author_update'))
    ) d
   where d.turn <= 2
  on conflict do nothing;
  get diagnostics upcoming = row_count;

  delete from public.notifications n where n.created_at < now() - interval '180 days';
  delete from public.announcement_posts p where p.posted_at < now() - interval '7 days';
  return next;
end;
$$;

/* Notices still to email, for up to max_readers readers, with where to send them. */
create function public.unsent_notices(max_readers integer default 50)
returns table (
  id uuid, user_id uuid, email text, display_name text, username text, unsubscribe_token uuid,
  kind public.notification_kind, author_id uuid, author_name text,
  work_id uuid, work_title text, release_date date, release_confirmed boolean,
  announcement_id uuid, announcement_title text, announcement_text text
)
language sql
stable
security definer
set search_path = ''
as $$
  with due as (
    select d.*, p.unsubscribe_token, u.email
      from public.notification_details d
      join public.email_preferences p on p.user_id = d.user_id
      join auth.users u on u.id = d.user_id and u.email is not null and u.email_confirmed_at is not null
                       and not coalesce(u.is_anonymous, false) and (u.banned_until is null or u.banned_until < now())
     where d.emailed_at is null
       and d.created_at > now() - interval '2 days'
       -- News they've already read in the inbox isn't sent again; a reminder was asked for.
       and case d.kind when 'release_reminder' then p.email_reminders else p.email_author_news and d.read_at is null end
  ),
  readers as (
    select distinct due.user_id from due order by due.user_id limit least(greatest(max_readers, 1), 100)
  )
  select due.id, due.user_id, due.email::text, pr.display_name, pr.username, due.unsubscribe_token,
         due.kind, due.author_id, due.author_name, due.work_id, due.work_title, due.release_date, due.release_confirmed,
         due.announcement_id, due.announcement_title, due.announcement_text
    from due
    join readers using (user_id)
    join public.profiles pr on pr.id = due.user_id
   order by due.user_id, due.kind = 'release_reminder' desc, due.created_at, due.id;
$$;

/* Turns off the emails above for whoever holds the token (see unsubscribe_monthly_picks). The inbox stays as it was. */
create function public.unsubscribe_notices(token uuid)
returns boolean
language sql
volatile
security definer
set search_path = ''
as $$
  with done as (
    update public.email_preferences
       set email_author_news = false, email_reminders = false
     where unsubscribe_token = token
    returning 1
  )
  select exists (select 1 from done);
$$;

revoke execute on function public.report_announcement(uuid, text, text), public.publish_announcement(uuid),
  public.moderate_announcement(uuid, text, text), public.my_notifications(integer, integer), public.unread_notifications(),
  public.send_due_notices(), public.unsent_notices(integer), public.unsubscribe_notices(uuid)
  from public, anon, authenticated;
grant execute on function public.report_announcement(uuid, text, text), public.publish_announcement(uuid),
  public.moderate_announcement(uuid, text, text), public.my_notifications(integer, integer), public.unread_notifications()
  to authenticated;
grant execute on function public.send_due_notices(), public.unsent_notices(integer) to service_role;
grant execute on function public.unsubscribe_notices(uuid) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- The feed
-- -----------------------------------------------------------------------------
-- As in 20261230000000_author_books.sql, and authors' updates: to readers who
-- follow or shelve them, in the update's own words as they stand now. One
-- without a book borrows the cover of the author's featured or best-known book.
drop function public.news_feed(integer);

create function public.news_feed(max_results integer default 12)
returns table (
  id uuid,
  kind public.news_kind,
  headline text,
  label text,
  title text,
  author_name text,
  work_id uuid,
  author_id uuid,
  cover_url text,
  cover_color text,
  source text,
  url text,
  happens_at timestamptz,
  published_at timestamptz,
  for_you boolean,
  shelf_status public.reading_status,
  book_id uuid,
  followed boolean,
  announcement_id uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  with mine as (
    select ub.work_id, ub.status, wc.author_id, lower(btrim(w.title)) as title_key
      from public.user_books ub
      join public.works w on w.id = ub.work_id
      left join public.work_contributors wc on wc.work_id = ub.work_id and wc.role = 'author'
     where ub.user_id = (select auth.uid())
  ),
  follows as (
    select af.author_id from public.author_follows af where af.user_id = (select auth.uid())
  ),
  current_items as (
    select n.*,
           (n.author_id in (select f.author_id from follows f)
            or exists (select 1 from public.work_contributors wc
                        where wc.work_id = n.work_id and wc.role = 'author'
                          and wc.author_id in (select f.author_id from follows f))) is true as followed
      from public.news_items n
     where (n.expires_at is null or n.expires_at > now())
       and (n.announcement_id is null or exists (
         select 1 from public.author_announcements a
           join public.authors au on au.id = a.author_id and au.is_verified
          where a.id = n.announcement_id and a.hidden_at is null))
  ),
  scored as (
    select n.*,
           (n.followed
            or exists (select 1 from mine m where m.work_id = n.work_id)
            or exists (select 1 from mine m where m.author_id = n.author_id)) as for_you,
           coalesce(
             (select m.status from mine m where m.work_id = n.work_id limit 1),
             (select m.status from mine m
               where n.work_id is null
                 and m.author_id = n.author_id
                 and m.title_key = lower(btrim(n.title))
               limit 1)
           ) as shelf_status,
           -- Which stream a story takes turns within: its bestseller list, else its kind.
           coalesce(n.data ->> 'list', n.kind::text) as stream
      from current_items n
  ),
  visible as (
    select s.*,
           row_number() over (
             partition by s.for_you, s.stream
             order by s.published_at::date desc, s.weight desc, (s.data ->> 'rank')::integer nulls last, s.published_at desc, s.id
           ) as turn
      from scored s
     -- Releases, headlines and updates are for readers of that author: theirs alone.
     where (s.kind not in ('release', 'article') and s.announcement_id is null) or s.for_you
  ),
  -- Each half in order: first story of every stream, then the second of every stream, and so on.
  laned as (
    select v.*,
           row_number() over (
             partition by v.for_you
             order by v.turn, v.weight desc, (v.data ->> 'rank')::integer nulls last, v.published_at desc, v.id
           ) as place
      from visible v
  )
  select l.id, l.kind,
         coalesce(a.title, left(regexp_replace(btrim(a.body), '\s+', ' ', 'g'), 140), l.headline),
         l.label, coalesce(w.title, l.title), l.author_name, l.work_id, l.author_id,
         coalesce(w.cover_url, l.cover_url, b.cover_url), coalesce(w.cover_color, b.cover_color),
         l.source, l.url, l.happens_at, l.published_at, l.for_you,
         l.shelf_status,
         -- The book the card's cover opens: the story's own, or (for a headline) the author's book on its cover.
         coalesce(l.work_id, (l.data ->> 'book_id')::uuid, b.id),
         l.followed,
         l.announcement_id
    from laned l
    left join public.works w on w.id = l.work_id
    left join public.author_announcements a on a.id = l.announcement_id
    left join lateral (
      select bw.id, bw.cover_url, bw.cover_color
        from public.work_contributors wc
        join public.works bw on bw.id = wc.work_id
        left join public.author_profiles p on p.author_id = wc.author_id
       where l.announcement_id is not null and l.work_id is null
         and wc.author_id = l.author_id and wc.role = 'author'
       order by bw.id is not distinct from p.featured_work_id desc, bw.shelved_count desc, bw.id
       limit 1
    ) b on true
   -- The reader's own stories take the odd places, everything else the even ones;
   -- when one half runs out, the other carries on.
   order by (l.place * 2 - case when l.for_you then 1 else 0 end), l.id
   limit least(greatest(max_results, 1), 50);
$$;
revoke execute on function public.news_feed(integer) from public;
grant execute on function public.news_feed(integer) to anon, authenticated;

-- As in 20261206000000_author_follows.sql, without the author's updates: their
-- page shows those in full.
create or replace function public.author_news(target uuid, max_results integer default 6)
returns table (
  id uuid,
  kind public.news_kind,
  headline text,
  label text,
  title text,
  author_name text,
  work_id uuid,
  author_id uuid,
  cover_url text,
  cover_color text,
  source text,
  url text,
  happens_at timestamptz,
  published_at timestamptz,
  for_you boolean,
  shelf_status public.reading_status,
  book_id uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  select n.id, n.kind, n.headline, n.label, coalesce(w.title, n.title), n.author_name, n.work_id, n.author_id,
         coalesce(w.cover_url, n.cover_url), w.cover_color, n.source, n.url, n.happens_at, n.published_at,
         -- Everything here is about this author, so "An author you read" would say nothing.
         false,
         (select ub.status from public.user_books ub
           where ub.user_id = (select auth.uid()) and ub.work_id = n.work_id),
         coalesce(n.work_id, (n.data ->> 'book_id')::uuid)
    from public.news_items n
    left join public.works w on w.id = n.work_id
   where n.author_id = target
     and n.announcement_id is null
     and (n.expires_at is null or n.expires_at > now())
   order by n.published_at desc, n.weight desc, n.id
   limit least(greatest(max_results, 1), 24);
$$;

-- -----------------------------------------------------------------------------
-- Merging duplicates keeps all of this
-- -----------------------------------------------------------------------------
-- Updates follow the author's page by themselves (on update cascade).
create or replace function public.merge_authors(p_keep uuid, p_dupe uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  -- First, so losing the duplicate's manager row doesn't withdraw them.
  update public.catalog_requests set author_id = p_keep where author_id = p_dupe;
  insert into public.author_views_daily as k (author_id, day, views)
  select p_keep, d.day, d.views from public.author_views_daily d where d.author_id = p_dupe
  on conflict (author_id, day) do update set views = k.views + excluded.views;
  update public.notifications set author_id = p_keep where author_id = p_dupe;
  update public.announcement_posts set author_id = p_keep where author_id = p_dupe;
  perform public.merge_authors_rows(p_keep, p_dupe);
end;
$$;

create or replace function public.merge_works(p_keep uuid, p_dupe uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_featured_by uuid[] := array(select p.author_id from public.author_profiles p where p.featured_work_id = p_dupe);
  v_updates uuid[] := array(select a.id from public.author_announcements a where a.work_id = p_dupe);
  v_dupe public.works;
begin
  select * into v_dupe from public.works w where w.id = p_dupe;
  -- Two open corrections for one book: keep's stands.
  update public.catalog_requests d set status = 'withdrawn', decided_at = now()
   where d.work_id = p_dupe and d.kind = 'correction' and d.status = 'pending'
     and exists (select 1 from public.catalog_requests k
                  where k.work_id = p_keep and k.author_id = d.author_id and k.kind = 'correction' and k.status = 'pending');
  update public.catalog_requests set work_id = p_keep where work_id = p_dupe;
  insert into public.author_book_links (author_id, work_id, links)
  select l.author_id, p_keep, l.links from public.author_book_links l where l.work_id = p_dupe
  on conflict do nothing;
  insert into public.work_buy_clicks_daily as k (work_id, day, clicks)
  select p_keep, d.day, d.clicks from public.work_buy_clicks_daily d where d.work_id = p_dupe
  on conflict (work_id, day) do update set clicks = k.clicks + excluded.clicks;
  update public.news_items set work_id = p_keep where work_id = p_dupe;
  insert into public.release_reminders (user_id, work_id, created_at)
  select r.user_id, p_keep, r.created_at from public.release_reminders r where r.work_id = p_dupe
  on conflict do nothing;
  -- A notice about each is a notice twice: keep's stands.
  delete from public.notifications d
   where d.work_id = p_dupe
     and exists (select 1 from public.notifications k
                  where k.user_id = d.user_id and k.event_key = replace(d.event_key, p_dupe::text, p_keep::text) and k.id <> d.id);
  update public.notifications d
     set work_id = p_keep, event_key = replace(d.event_key, p_dupe::text, p_keep::text)
   where d.work_id = p_dupe;

  perform public.merge_works_rows(p_keep, p_dupe);

  update public.works w
     set release_date = v_dupe.release_date, release_confirmed = v_dupe.release_confirmed
   where w.id = p_keep and w.release_date is null and v_dupe.release_date is not null;
  update public.author_profiles p
     set featured_work_id = p_keep
   where p.author_id = any (v_featured_by)
     and public.is_credited(p.author_id, p_keep);
  update public.author_announcements a
     set work_id = p_keep
   where a.id = any (v_updates)
     and public.is_credited(a.author_id, p_keep);
end;
$$;
