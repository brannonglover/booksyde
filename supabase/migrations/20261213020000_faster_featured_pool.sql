-- The home page's pick of the day took over 2 seconds: featured_pool counted
-- the editions of every book with a cover (11,000+) just to keep 30 of them.
--
-- Same books, same order, far less work: once there's a crowd, a book only
-- makes the top `max_results` if it's shelved at least as often as the book in
-- last place, so find that count first and count editions for only those
-- (about 500 books today, rather than every book).
--
-- plpgsql so the cut-off is worked out once, up front. (Written as one SQL
-- statement, the planner re-ran the cut-off lookup for every row.)
create or replace function public.featured_pool(max_results integer default 30)
returns table (work_id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  pool_size integer := least(greatest(max_results, 1), 100);
  cutoff integer;
begin
  if not coalesce(public.has_crowd(), false) then
    -- Before there's a crowd: the books with the most editions.
    return query
      select w.id
        from public.works w
       where w.cover_url is not null
       order by (select count(*) from public.editions e where e.work_id = w.id) desc, w.title
       limit pool_size;
    return;
  end if;

  -- How often the last book in the pool has been shelved.
  select w.shelved_count into cutoff
    from public.works w
   where w.cover_url is not null
   order by w.shelved_count desc nulls last
  offset pool_size - 1
   limit 1;

  if cutoff is null then
    -- Fewer covered books than the pool, or the last one has no count: rank them all.
    return query
      select w.id
        from public.works w
       where w.cover_url is not null
       order by w.shelved_count desc nulls last,
                (select count(*) from public.editions e where e.work_id = w.id) desc,
                w.title
       limit pool_size;
    return;
  end if;

  return query
    select w.id
      from public.works w
     where w.cover_url is not null
       and w.shelved_count >= cutoff
     order by w.shelved_count desc,
              (select count(*) from public.editions e where e.work_id = w.id) desc,
              w.title
     limit pool_size;
end;
$$;
