-- Let the app hear about new club posts while a club is open (Supabase Realtime).
-- Realtime checks the "Members view posts" policy for each listener, so only
-- members of a club are told about its posts.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'club_posts'
  ) then
    alter publication supabase_realtime add table public.club_posts;
  end if;
end $$;
