-- monthly_picks() timed out for a reader with 300-odd books read, which stopped
-- the January 2027 letter for everyone on 25 December. To say "because you loved…" it
-- found the closest loved book for every candidate in the catalogue, then kept
-- twelve. It now keeps the twelve first: 23 seconds becomes 0.1, same picks.
-- Only the taste step changes; grants carry over with "create or replace".

create or replace function public.monthly_picks(target uuid, max_results integer default 6)
returns table (work_id uuid, reason text, context text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_max integer := least(greatest(max_results, 1), 12);
  v_picked uuid[] := '{}';
  v_releases integer := 0;
  v_waiting integer := 0;
  r record;
begin
  -- 1. The next book in each series they're working through.
  for r in
    with progress as (
      select sw.series_id, max(sw.position) as read_to, max(ub.finished_at) as latest
        from public.user_books ub
        join public.series_works sw on sw.work_id = ub.work_id
       where ub.user_id = target and ub.status = 'read' and sw.position is not null
       group by sw.series_id
    )
    select nxt.work_id as id, s.name as ctx
      from progress p
      join public.series s on s.id = p.series_id
      cross join lateral (
        select sw.work_id
          from public.series_works sw
         where sw.series_id = p.series_id
           and sw.position > p.read_to
           and not exists (
             select 1 from public.user_books ub
              where ub.user_id = target and ub.work_id = sw.work_id and ub.status <> 'want_to_read'
           )
         order by sw.position
         limit 1
      ) nxt
     order by p.latest desc nulls last
     limit 2
  loop
    exit when cardinality(v_picked) >= v_max;
    continue when r.id = any(v_picked);
    work_id := r.id; reason := 'series'; context := r.ctx;
    v_picked := v_picked || r.id;
    return next;
  end loop;

  -- 2. New and coming books by authors they follow or have read, from the
  --    news job's release stories: out in the last two months or the next six weeks.
  for r in
    with theirs as (
      select af.author_id, 2 as weight from public.author_follows af where af.user_id = target
      union all
      select wc.author_id, 1
        from public.user_books ub
        join public.work_contributors wc on wc.work_id = ub.work_id and wc.role = 'author'
       where ub.user_id = target and ub.status in ('read', 'reading')
    ),
    authors as (
      select t.author_id, max(t.weight) as weight from theirs t group by t.author_id
    )
    select n.work_id as id, a.name as ctx
      from public.news_items n
      join authors au on au.author_id = n.author_id
      join public.authors a on a.id = n.author_id
     where n.kind = 'release'
       and n.work_id is not null
       and coalesce(n.happens_at, n.published_at) between now() - interval '60 days' and now() + interval '45 days'
       and not exists (
         select 1 from public.user_books ub
          where ub.user_id = target and ub.work_id = n.work_id and ub.status <> 'want_to_read'
       )
     order by au.weight desc, abs(extract(epoch from coalesce(n.happens_at, n.published_at) - now())), n.id
     limit 4
  loop
    exit when v_releases >= 2 or cardinality(v_picked) >= v_max;
    continue when r.id = any(v_picked);
    work_id := r.id; reason := 'new_release'; context := r.ctx;
    v_picked := v_picked || r.id;
    v_releases := v_releases + 1;
    return next;
  end loop;

  -- 3. What's been waiting at the front of their Want to Read shelf.
  for r in
    select ub.work_id as id
      from public.user_books ub
     where ub.user_id = target and ub.status = 'want_to_read'
     order by ub.position asc nulls first, ub.shelved_at desc
     limit 4
  loop
    exit when v_waiting >= 2 or cardinality(v_picked) >= v_max;
    continue when r.id = any(v_picked);
    work_id := r.id; reason := 'want_to_read'; context := null;
    v_picked := v_picked || r.id;
    v_waiting := v_waiting + 1;
    return next;
  end loop;

  -- 4. Taste: weigh each tag by how much they liked the books carrying it
  --    (5 stars = 3, 4+ = 2, read but unrated or still reading = 1, under 4 = 0),
  --    then the unshelved books whose tags add up highest.
  for r in
    with liked as (
      select ub.work_id,
             case
               when rv.rating >= 4.5 then 3
               when rv.rating >= 4 then 2
               when rv.rating is null then 1
               else 0
             end as weight
        from public.user_books ub
        left join public.reviews rv on rv.user_id = ub.user_id and rv.work_id = ub.work_id
       where ub.user_id = target and ub.status in ('read', 'reading')
    ),
    taste as (
      select wt.tag_id, sum(l.weight) as weight
        from liked l
        join public.work_tags wt on wt.work_id = l.work_id
        join public.tags t on t.id = wt.tag_id and t.kind <> 'content_warning'
       where l.weight > 0
       group by wt.tag_id
    ),
    pick as (
      select wt.work_id, sum(ta.weight) as score
        from taste ta
        join public.work_tags wt on wt.tag_id = ta.tag_id
       where not exists (
         select 1 from public.user_books ub where ub.user_id = target and ub.work_id = wt.work_id
       )
       group by wt.work_id
    ),
    -- Only the dozen that will be used: naming the loved book is the slow part,
    -- and doing it for every candidate timed out for readers with big shelves.
    best as (
      select p.work_id, p.score, w.cover_url is not null as has_cover, w.shelved_count, w.ratings_count, w.title
        from pick p
        join public.works w on w.id = p.work_id
       order by p.score desc, (w.cover_url is not null) desc, w.shelved_count desc, w.ratings_count desc, w.title
       limit 12
    )
    select b.work_id as id, seed.title as ctx
      from best b
      -- The loved book it has the most in common with, to say "because you loved…".
      cross join lateral (
        select sw.title
          from liked l
          join public.works sw on sw.id = l.work_id
          join public.work_tags mine on mine.work_id = l.work_id
          join public.work_tags theirs on theirs.work_id = b.work_id and theirs.tag_id = mine.tag_id
         where l.weight > 0
         group by sw.id, sw.title, l.weight
         order by count(*) desc, l.weight desc, sw.title
         limit 1
      ) seed
     order by b.score desc, b.has_cover desc, b.shelved_count desc, b.ratings_count desc, b.title
  loop
    exit when cardinality(v_picked) >= v_max;
    continue when r.id = any(v_picked);
    work_id := r.id; reason := 'taste'; context := r.ctx;
    v_picked := v_picked || r.id;
    return next;
  end loop;

  -- 5. Readers with little on their shelves yet: what everyone's shelving.
  if cardinality(v_picked) < v_max then
    for r in
      select w.id
        from public.works w
       where w.cover_url is not null
         and w.shelved_count > 0
         and w.id <> all(v_picked)
         and not exists (
           select 1 from public.user_books ub where ub.user_id = target and ub.work_id = w.id
         )
       order by w.shelved_count desc, w.ratings_count desc, w.title
       limit v_max - cardinality(v_picked)
    loop
      work_id := r.id; reason := 'popular'; context := null;
      return next;
    end loop;
  end if;
end;
$$;
