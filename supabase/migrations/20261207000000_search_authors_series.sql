-- Author search also finds the authors of a matching series. Searching
-- "golden city" listed the Golden City books but left the Authors panel
-- empty, because search_authors only looked at author names. An author now
-- also matches when one of their books is in a series that the query
-- matches, by the same rule search_catalog uses for series
-- (20261129000000_search_catalog_series.sql). Authors matched by name still
-- come first; series matches follow, best match first.
create or replace function public.search_authors(q text, max_results integer default 6)
returns table (id uuid, name text, birth_date date, death_date date, works integer)
language sql
stable
set search_path = public, extensions
as $$
  with input as (select trim(coalesce(q, '')) as q),
  by_series as (
    select wc.author_id,
           max(greatest(word_similarity(i.q, s.name),
                        case when i.q ilike '%' || s.name || '%' then 1 else 0 end)) as score
      from input i
      join public.series s
        on word_similarity(i.q, s.name) >= 0.45
        or s.name ilike '%' || i.q || '%'
        -- "the golden city", "golden city book 2"
        or i.q ilike '%' || s.name || '%'
      join public.series_works sw on sw.series_id = s.id
      join public.work_contributors wc on wc.work_id = sw.work_id and wc.role = 'author'
     group by wc.author_id
  )
  select a.id, a.name, a.birth_date, a.death_date,
         (select count(*)::integer from public.work_contributors wc where wc.author_id = a.id)
    from input i
    cross join public.authors a
    left join by_series m on m.author_id = a.id
   where length(i.q) >= 2
     and (word_similarity(i.q, a.name) >= 0.45
          or a.name ilike '%' || i.q || '%'
          or m.score is not null)
   order by (word_similarity(i.q, a.name) >= 0.45 or a.name ilike '%' || i.q || '%') desc,
            greatest(word_similarity(i.q, a.name), coalesce(m.score, 0)) desc,
            a.name
   limit least(greatest(max_results, 1), 50);
$$;
