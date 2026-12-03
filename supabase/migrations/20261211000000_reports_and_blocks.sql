-- Reporting and blocking (App Store guideline 1.2: apps with user content
-- need a way to report objectionable content and to block abusive users).
--
-- Reports: a reader flags a club post, a review or a profile. The report is
-- stored here (with a copy of what was reported, in case it's edited or
-- deleted before we look) and the website emails the team. What you report
-- disappears for you straight away.
--
-- Blocks: a reader blocks another. The blocked reader's posts, reviews,
-- shelves and activity are hidden from the blocker, any follow between the
-- two goes in both directions, and neither can follow the other again until
-- the block is lifted. The blocked reader isn't told.
--
-- The hiding happens in row level security, so it applies to every query the
-- apps make, and to get_club_posts() and get_feed(), which run as the caller.

-- =============================================================================
-- REPORTS
-- =============================================================================
create type public.report_target as enum ('club_post', 'review', 'profile');
create type public.report_reason as enum ('spam', 'harassment', 'hate', 'sexual', 'violence', 'self_harm', 'other');

create table public.reports (
  id             uuid primary key default gen_random_uuid(),
  reporter_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  target_type    public.report_target not null,
  target_id      uuid not null,
  reason         public.report_reason not null,
  details        text check (char_length(details) <= 1000),
  -- Filled in by the trigger below: whose content it is, and what it said.
  target_user_id uuid references public.profiles (id) on delete set null,
  snapshot       jsonb not null default '{}'::jsonb,
  -- Set once the team has been emailed; resolved_at once someone has dealt with it.
  notified_at    timestamptz,
  resolved_at    timestamptz,
  created_at     timestamptz not null default now(),
  unique (reporter_id, target_type, target_id)
);

create index reports_open_idx on public.reports (created_at) where resolved_at is null;
create index reports_target_user_idx on public.reports (target_user_id);

-- Check the thing being reported exists and is visible to the reporter, and
-- keep a copy of it. Security definer so the copy can be taken even of a
-- spoiler-hidden post; the reporter can't read the snapshot back (see grants).
create function public.prepare_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.reporter_id := auth.uid();
  if new.target_type = 'club_post' then
    select p.user_id, jsonb_build_object('body', p.body, 'club_id', p.club_id, 'club_slug', c.slug, 'club_name', c.name)
      into new.target_user_id, new.snapshot
      from public.club_posts p
      join public.clubs c on c.id = p.club_id
     where p.id = new.target_id
       and exists (select 1 from public.club_members m where m.club_id = p.club_id and m.user_id = auth.uid());
  elsif new.target_type = 'review' then
    select r.user_id, jsonb_build_object('body', r.body, 'rating', r.rating, 'work_id', r.work_id, 'work_title', w.title)
      into new.target_user_id, new.snapshot
      from public.reviews r
      join public.works w on w.id = r.work_id
     where r.id = new.target_id
       and public.can_view_user(r.user_id);
  else
    select pr.id, jsonb_build_object('username', pr.username, 'display_name', pr.display_name, 'bio', pr.bio, 'avatar_url', pr.avatar_url)
      into new.target_user_id, new.snapshot
      from public.profiles pr
     where pr.id = new.target_id;
  end if;

  if new.target_user_id is null then
    raise exception 'Nothing to report' using errcode = 'P0002';
  end if;
  if new.target_user_id = auth.uid() then
    raise exception 'You can''t report yourself' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger reports_prepare before insert on public.reports
  for each row execute function public.prepare_report();

alter table public.reports enable row level security;

create policy "File reports as yourself" on public.reports
  for insert to authenticated with check (reporter_id = (select auth.uid()));
create policy "See your own reports" on public.reports
  for select using (reporter_id = (select auth.uid()));

-- Readers write only what they're reporting and why, and read back only that:
-- not the snapshot, nor what the team did about it. The team works with the
-- service role. anon gets the same read grant because the reviews policy
-- below looks in this table for every visitor (RLS gives them no rows).
revoke all on public.reports from anon, authenticated;
grant insert (target_type, target_id, reason, details) on public.reports to authenticated;
grant select (id, reporter_id, target_type, target_id, reason, details, created_at) on public.reports to anon, authenticated;

-- =============================================================================
-- BLOCKS
-- =============================================================================
create table public.blocks (
  blocker_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create index blocks_blocked_idx on public.blocks (blocked_id);

alter table public.blocks enable row level security;

create policy "See who you've blocked" on public.blocks
  for select using (blocker_id = (select auth.uid()));
create policy "Block as yourself" on public.blocks
  for insert to authenticated with check (blocker_id = (select auth.uid()));
create policy "Unblock" on public.blocks
  for delete to authenticated using (blocker_id = (select auth.uid()));

revoke all on public.blocks from anon, authenticated;
grant select on public.blocks to anon, authenticated;
grant insert (blocked_id) on public.blocks to authenticated;
grant delete on public.blocks to authenticated;

-- A block ends any follow (or follow request) between the two, both ways.
-- The follow counters update through their own trigger.
create function public.drop_follows_on_block()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.follows f
   where (f.follower_id = new.blocker_id and f.following_id = new.blocked_id)
      or (f.follower_id = new.blocked_id and f.following_id = new.blocker_id);
  return null;
end;
$$;

create trigger blocks_drop_follows after insert on public.blocks
  for each row execute function public.drop_follows_on_block();

-- Has either of these two readers blocked the other? Security definer: you
-- can't see blocks against you, but they still stop you following.
create function public.is_blocked_between(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks bl
     where (bl.blocker_id = a and bl.blocked_id = b)
        or (bl.blocker_id = b and bl.blocked_id = a)
  );
$$;

revoke execute on function public.is_blocked_between(uuid, uuid) from public, anon;
grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;

drop policy "Follow as yourself" on public.follows;
create policy "Follow as yourself" on public.follows
  for insert to authenticated with check (
    follower_id = (select auth.uid()) and not public.is_blocked_between(follower_id, following_id)
  );

-- =============================================================================
-- WHAT A READER SEES
-- =============================================================================

-- Someone you've blocked is as good as private to you: their shelves,
-- reading, reviews, follows and activity are hidden (everything that uses
-- this). Their bookplate itself stays readable, so the app can say you've
-- blocked them and offer to undo it.
create or replace function public.can_view_user(target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select target = auth.uid()
      or (
        not exists (select 1 from public.blocks bl where bl.blocker_id = auth.uid() and bl.blocked_id = target)
        and (
          exists (select 1 from public.profiles p where p.id = target and not p.is_private)
          or exists (select 1 from public.follows f
                      where f.follower_id = auth.uid()
                        and f.following_id = target
                        and f.status = 'accepted')
        )
      );
$$;

-- Reviews: also hide the ones you've reported.
drop policy "View reviews of visible users" on public.reviews;
create policy "View reviews of visible users" on public.reviews
  for select using (
    public.can_view_user(user_id)
    and not exists (
      select 1 from public.reports rp
       where rp.reporter_id = (select auth.uid()) and rp.target_type = 'review' and rp.target_id = reviews.id
    )
  );

-- Review comments: hide those by readers you've blocked (comments on hidden
-- reviews are already hidden with them).
drop policy "View comments on visible reviews" on public.review_comments;
create policy "View comments on visible reviews" on public.review_comments
  for select using (
    exists (select 1 from public.reviews r where r.id = review_id)
    and not exists (select 1 from public.blocks bl where bl.blocker_id = (select auth.uid()) and bl.blocked_id = review_comments.user_id)
  );

-- Club posts: members still see the discussion, less posts by readers they've
-- blocked and posts they've reported. get_club_posts() runs as the caller, so
-- this is what filters it.
drop policy "Members view posts" on public.club_posts;
create policy "Members view posts" on public.club_posts
  for select using (
    public.is_club_member(club_id)
    and not exists (select 1 from public.blocks bl where bl.blocker_id = (select auth.uid()) and bl.blocked_id = club_posts.user_id)
    and not exists (
      select 1 from public.reports rp
       where rp.reporter_id = (select auth.uid()) and rp.target_type = 'club_post' and rp.target_id = club_posts.id
    )
  );
