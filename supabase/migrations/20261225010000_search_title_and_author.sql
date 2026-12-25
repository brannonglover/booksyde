-- Catalogue search copes with a title and its author typed together, and puts
-- the book named first. "quicksilver by callie hart" found nothing, though we
-- hold it: the text index covers titles and subtitles only, and the fuzzy
-- match asks whether the whole query looks like the title, or like the
-- author's name, which with both typed is true of neither when they're short.
-- Now a book also matches when the query contains (nearly) all of its title
-- and names one of its authors, by full name (typos allowed) or surname. A
-- book titled exactly what was typed goes ahead of longer titles that contain
-- it. Otherwise the same as 20261129000000_search_catalog_series.sql.
create or replace function public.search_catalog(
  q           text default '',
  tag_slugs   text[] default '{}',
  max_results integer default 30
)
returns setof public.works
language sql
stable
set search_path = public, extensions
as $$
  -- Not materialized: used twice, it would otherwise be a table, and the query re-parsed for every book.
  with input as not materialized (
    select nullif(trim(coalesce(q, '')), '') as q,
           regexp_replace(upper(coalesce(q, '')), '[^0-9X]', '', 'g') as isbn,
           -- The query's words, for finding a surname among them.
           regexp_split_to_array(lower(trim(coalesce(q, ''))), '[^[:alnum:]''’-]+') as words
  ),
  -- Books whose title and author are both in the query.
  by_title_and_author as materialized (
    select distinct w.id
      from input i
      join public.authors a
        -- One word can't be both. (A case, so a one-word search skips the work.)
        on case when cardinality(i.words) > 1
                then lower(split_part(a.name, ' ', -1)) = any (i.words) or word_similarity(a.name, i.q) >= 0.7
                else false end
      join public.work_contributors wc on wc.author_id = a.id and wc.role = 'author'
      join public.works w on w.id = wc.work_id
     -- The title before any subtitle: nobody types those.
     where word_similarity(split_part(w.title, ':', 1), i.q) >= 0.8
  ),
  scored as (
    select w,
           case when i.q is null then 0 else
             -- Exact ISBN beats everything.
             (case when length(i.isbn) in (10, 13) and exists (
                     select 1 from public.editions e
                      where e.work_id = w.id and (e.isbn_13 = i.isbn or e.isbn_10 = i.isbn))
                   then 10 else 0 end)
             + (case when w.id in (select b.id from by_title_and_author b) then 3 else 0 end)
             -- Titled exactly this; the title's own "The" may be left off.
             + (case when lower(i.q) in (lower(w.title), regexp_replace(lower(w.title), '^(the|a|an)\s+', ''))
                     then 3 else 0 end)
             + 2 * ts_rank(w.search, websearch_to_tsquery('english', i.q))
             + word_similarity(i.q, w.title)
             + (case when w.title ilike i.q || '%' then 0.5 else 0 end)
             + coalesce((select max(word_similarity(i.q, a.name))
                           from public.work_contributors wc
                           join public.authors a on a.id = wc.author_id
                          where wc.work_id = w.id), 0)
             -- Its series: "bloodwing academy" finds On Wings of Blood (Bloodwing Academy #1).
             + coalesce((select max(greatest(word_similarity(i.q, s.name),
                                             case when i.q ilike '%' || s.name || '%' then 1 else 0 end))
                           from public.series_works sw
                           join public.series s on s.id = sw.series_id
                          where sw.work_id = w.id), 0)
             + coalesce((select max(case when t.slug = lower(i.q) or t.name ilike i.q then 1 else 0 end)
                           from public.work_tags wt
                           join public.tags t on t.id = wt.tag_id
                          where wt.work_id = w.id and wt.votes > 0), 0)
           end as score
      from public.works w, input i
     where
       -- Every chosen tag must be on the book.
       not exists (
         select 1 from unnest(coalesce(tag_slugs, '{}')) s(slug)
          where not exists (
            select 1 from public.work_tags wt
              join public.tags t on t.id = wt.tag_id
             where wt.work_id = w.id and t.slug = s.slug and wt.votes > 0))
       and (
         i.q is null
         or w.search @@ websearch_to_tsquery('english', i.q)
         or word_similarity(i.q, w.title) >= 0.45
         or w.title ilike '%' || i.q || '%'
         or w.id in (select b.id from by_title_and_author b)
         or exists (
           select 1 from public.work_contributors wc
             join public.authors a on a.id = wc.author_id
            where wc.work_id = w.id and (word_similarity(i.q, a.name) >= 0.45 or a.name ilike '%' || i.q || '%'))
         or exists (
           select 1 from public.series_works sw
             join public.series s on s.id = sw.series_id
            where sw.work_id = w.id
              and (word_similarity(i.q, s.name) >= 0.45
                   or s.name ilike '%' || i.q || '%'
                   -- "the bloodwing academy", "bloodwing academy book 2"
                   or i.q ilike '%' || s.name || '%'))
         or (length(i.isbn) in (10, 13) and exists (
           select 1 from public.editions e
            where e.work_id = w.id and (e.isbn_13 = i.isbn or e.isbn_10 = i.isbn)))
         or exists (
           select 1 from public.work_tags wt
             join public.tags t on t.id = wt.tag_id
            where wt.work_id = w.id and wt.votes > 0 and (t.slug = lower(i.q) or t.name ilike i.q))
       )
  )
  select (s.w).*
    from scored s
   order by s.score desc, (s.w).shelved_count desc, (s.w).ratings_count desc, (s.w).title
   limit least(greatest(max_results, 1), 100);
$$;
