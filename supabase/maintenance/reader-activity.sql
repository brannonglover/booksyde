-- Who's still reading? One row per reader, newest first. Read-only: paste into
-- Supabase → SQL Editor and run.
--
-- "Last sign in" in Authentication → Users only changes when someone signs in
-- again. The app and website stay signed in and quietly refresh the session
-- instead, so a reader who opens the app every day can still show a sign-in
-- from weeks ago. last_opened (the latest session refresh) is the better
-- "were they here?", and last_did_something is when they last shelved, rated,
-- voted, posted or followed.
with acts as (
  select user_id, updated_at as at from public.user_books
  union all select user_id, updated_at from public.reading_sessions
  union all select user_id, updated_at from public.reviews
  union all select user_id, created_at from public.tag_votes
  union all select user_id, updated_at from public.club_posts
  union all select follower_id, created_at from public.follows
),
did as (
  select user_id, max(at) as last_did_something, count(*) as actions
    from acts group by user_id
),
seen as (
  select user_id,
         max(coalesce(refreshed_at::timestamptz, updated_at)) as last_opened,
         -- The newest session's browser or phone, to tell app from website.
         (array_agg(user_agent order by coalesce(refreshed_at::timestamptz, updated_at) desc))[1] as last_device
    from auth.sessions group by user_id
)
select u.email,
       p.username,
       u.created_at::date as joined,
       u.last_sign_in_at::date as last_sign_in,
       s.last_opened,
       d.last_did_something,
       coalesce(d.actions, 0) as actions,
       (select count(*) from public.user_books ub where ub.user_id = u.id) as books,
       case
         -- Asked for a code (Supabase makes the account then) but never entered it.
         when u.email_confirmed_at is null and u.last_sign_in_at is null then 'never finished joining'
         when greatest(s.last_opened, d.last_did_something) > now() - interval '3 days' then 'active'
         when greatest(s.last_opened, d.last_did_something) > now() - interval '14 days' then 'quiet'
         else 'gone quiet'
       end as status,
       case when s.last_device ilike '%okhttp%' or s.last_device ilike '%expo%' or s.last_device ilike '%cfnetwork%'
                 or s.last_device ilike '%darwin%' then 'app'
            when s.last_device is null then null
            else 'website' end as last_used_on
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join did d on d.user_id = u.id
  left join seen s on s.user_id = u.id
 order by greatest(s.last_opened, d.last_did_something, u.created_at) desc nulls last;
