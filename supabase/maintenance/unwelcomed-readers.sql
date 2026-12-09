-- Readers who never got the welcome letter. Paste into Supabase → SQL Editor.
--
-- The welcome migration (20261212000000_welcome_email.sql) marked everyone
-- already signed up as welcomed, all with the same timestamp, without sending
-- anything. Real sends each get their own moment, so that shared timestamp
-- picks out exactly the readers who were marked but never emailed.
--
-- This clears their mark so the letter can go out (lib/welcome.ts only sends
-- to readers whose welcomed_at is empty), and lists who it cleared. Your own
-- accounts are left alone. Readers who never confirmed their email are left
-- alone too: sendWelcome would skip them anyway.
with batch as (
  select welcomed_at
    from public.email_preferences
   where welcomed_at is not null
   group by welcomed_at
  having count(*) > 1
   order by count(*) desc
   limit 1
)
update public.email_preferences ep
   set welcomed_at = null
  from batch, auth.users u
 where ep.welcomed_at = batch.welcomed_at
   and u.id = ep.user_id
   and u.email_confirmed_at is not null
   and u.email not ilike 'brannonglover%'
returning ep.user_id, u.email, u.created_at::date as joined;
