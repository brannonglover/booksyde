-- Invite links for private clubs.
--
-- A private club is hidden from everyone but its members, and RLS only lets a
-- reader add themselves to a public club, so until now a buddy read could
-- only ever hold the reader who started it. Now an owner or moderator gets a
-- secret link (/clubs/invite/<token>) to send to friends; any signed-in
-- reader who opens it can join. Resetting the link makes the old one stop
-- working.
--
-- The token lives in its own table with RLS on and no policies, so no reader
-- can select it directly (not even other members of the club). Everything
-- goes through the security definer functions below, which check who's asking.

create table public.club_invites (
  club_id    uuid primary key references public.clubs (id) on delete cascade,
  -- Two random UUIDs, dashes stripped: 244 random bits, safe in a URL.
  token      text not null unique
             default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

alter table public.club_invites enable row level security;
-- No policies: only the functions below read or write invites.

-- The club's invite token, made on first ask. Owners and moderators only.
-- p_reset swaps in a new token, so links already sent stop working.
create function public.club_invite_token(p_club_id uuid, p_reset boolean default false)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text;
begin
  if auth.uid() is null or not public.is_club_admin(p_club_id) then
    raise exception 'Only the club''s owner or moderators can invite readers.' using errcode = '42501';
  end if;

  if p_reset then
    delete from public.club_invites where club_id = p_club_id;
  end if;

  insert into public.club_invites (club_id) values (p_club_id)
  on conflict (club_id) do nothing;

  select i.token into v_token from public.club_invites i where i.club_id = p_club_id;
  return v_token;
end;
$$;

-- What an invite link leads to, so the invite page can say which club it is
-- before the reader joins (or signs in). Holding the token is what lets you
-- see a private club's name; a wrong or reset token returns no row.
create function public.club_invite_preview(p_token text)
returns table (
  id           uuid,
  slug         text,
  name         text,
  description  text,
  cover_color  text,
  is_private   boolean,
  member_count integer,
  is_member    boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.slug, c.name, c.description, c.cover_color, c.is_private,
         (select count(*)::integer from public.club_members m where m.club_id = c.id),
         exists (select 1 from public.club_members m where m.club_id = c.id and m.user_id = auth.uid())
    from public.club_invites i
    join public.clubs c on c.id = i.club_id
   where i.token = p_token;
$$;

-- Join the club an invite link belongs to. Returns the club's slug (null for
-- a wrong or reset link). Joining twice is fine.
create function public.join_club_with_invite(p_token text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club_id uuid;
  v_slug    text;
begin
  if auth.uid() is null then
    raise exception 'Sign in to join a club.' using errcode = '42501';
  end if;

  select c.id, c.slug into v_club_id, v_slug
    from public.club_invites i
    join public.clubs c on c.id = i.club_id
   where i.token = p_token;
  if v_club_id is null then
    return null;
  end if;

  insert into public.club_members (club_id, user_id, role)
  values (v_club_id, auth.uid(), 'member')
  on conflict (club_id, user_id) do nothing;
  return v_slug;
end;
$$;

revoke execute on function public.club_invite_token(uuid, boolean) from public, anon;
grant execute on function public.club_invite_token(uuid, boolean) to authenticated;
-- Signed-out readers see which club they're invited to before signing in.
revoke execute on function public.club_invite_preview(text) from public;
grant execute on function public.club_invite_preview(text) to anon, authenticated;
revoke execute on function public.join_club_with_invite(text) from public, anon;
grant execute on function public.join_club_with_invite(text) to authenticated;
