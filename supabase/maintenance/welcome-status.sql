-- Where each reader stands with the welcome letter. Read-only: paste into
-- Supabase → SQL Editor and run.
--
-- welcome:
--   sent?           welcomed_at is set (sent, or marked by the welcome migration)
--   waiting         no welcomed_at yet; the daily sweep sends it if they joined in the last 7 days
--   too old for sweep  no welcomed_at and joined over 7 days ago, so only a by-hand send reaches them
--   no prefs row    no email_preferences row, so nothing can ever send it
--   not confirmed   never entered their code; the letter waits for that
select u.id,
       u.email,
       u.created_at::date as joined,
       ep.welcomed_at,
       count(*) over (partition by ep.welcomed_at) as same_moment,
       case
         when u.email_confirmed_at is null then 'not confirmed'
         when ep.user_id is null then 'no prefs row'
         when ep.welcomed_at is not null then 'sent?'
         when u.created_at > now() - interval '7 days' then 'waiting'
         else 'too old for sweep'
       end as welcome
  from auth.users u
  left join public.email_preferences ep on ep.user_id = u.id
 order by u.created_at desc;
