-- Folding a duplicate author into the one that stays.
--
-- Open Library often files one person under two or more author records, and
-- the importers mirrored each as its own `authors` row, so one person had
-- two author pages, two follower counts and two photos. The merge script
-- (apps/web/scripts/merge-duplicate-authors.mts) decides which rows are one
-- person and calls this for each.
--
-- merge_authors(keep, dupe) moves dupe's credits, follows and news onto
-- keep, fills keep's empty fields from dupe (the photo with its credit, as
-- one), deletes dupe and lets the follow trigger recount keep's followers.
-- Keep's Open Library id stays; dupe's is dropped with the row (the
-- importers find keep by name when Open Library hands them dupe's id again).
-- Defining it changes no data; only the service role may call it.

create function public.merge_authors(p_keep uuid, p_dupe uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_dupe public.authors;
begin
  if p_keep = p_dupe then
    raise exception 'merge_authors: keep and dupe are the same author (%)', p_keep;
  end if;
  perform 1 from public.authors where id = p_keep;
  if not found then
    raise exception 'merge_authors: no author % to keep', p_keep;
  end if;
  select * into v_dupe from public.authors where id = p_dupe;
  if not found then
    raise exception 'merge_authors: no duplicate author %', p_dupe;
  end if;

  -- Credits: a work crediting both keeps keep's credit (and the earlier position).
  update public.work_contributors k
     set position = least(k.position, d.position)
    from public.work_contributors d
   where k.author_id = p_keep and d.author_id = p_dupe
     and d.work_id = k.work_id and d.role = k.role;
  insert into public.work_contributors (work_id, author_id, role, position)
  select wc.work_id, p_keep, wc.role, wc.position
    from public.work_contributors wc
   where wc.author_id = p_dupe
  on conflict (work_id, author_id, role) do nothing;
  delete from public.work_contributors where author_id = p_dupe;

  -- Follows: a reader following both keeps the older follow.
  insert into public.author_follows (user_id, author_id, created_at)
  select af.user_id, p_keep, af.created_at
    from public.author_follows af
   where af.author_id = p_dupe
  on conflict (user_id, author_id) do update
    set created_at = least(public.author_follows.created_at, excluded.created_at);
  delete from public.author_follows where author_id = p_dupe;

  update public.news_items set author_id = p_keep where author_id = p_dupe;

  -- Dupe goes before keep is filled in: open_library_id is unique, and keep
  -- may take dupe's when it has none of its own.
  delete from public.authors where id = p_dupe;

  -- Keep's own fields win; dupe only fills what keep lacks.
  update public.authors k
     set bio                  = coalesce(k.bio, v_dupe.bio),
         photo_url            = coalesce(k.photo_url, v_dupe.photo_url),
         photo_credit         = case when k.photo_url is null then v_dupe.photo_credit else k.photo_credit end,
         photo_credit_url     = case when k.photo_url is null then v_dupe.photo_credit_url else k.photo_credit_url end,
         birth_date           = coalesce(k.birth_date, v_dupe.birth_date),
         death_date           = coalesce(k.death_date, v_dupe.death_date),
         open_library_id      = coalesce(k.open_library_id, v_dupe.open_library_id),
         -- The books Open Library files under dupe's record were never
         -- fetched for keep, so the daily author job should look again soon.
         catalogue_checked_at = case when v_dupe.open_library_id is null then k.catalogue_checked_at end
   where k.id = p_keep;
end;
$$;

revoke execute on function public.merge_authors(uuid, uuid) from public, anon, authenticated;
grant execute on function public.merge_authors(uuid, uuid) to service_role;
