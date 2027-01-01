-- Fold "Wings So Wicked Special Edition" into Wings So Wicked.
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue on
-- 30 Dec 2026 (by calling merge_works through the REST API). Safe to run twice;
-- once the duplicate is gone it does nothing.
--
-- Open Library files the special edition as a work of its own (OL37941718W), so
-- Emily Blackwood's page showed the book twice, the second time with no cover.
-- It has no shelves, ratings or reviews of its own (checked 30 Dec 2026).
--
-- merge_works() moves its edition (ISBN 9781958968093) onto the book that stays
-- and points its old address there. Holding that ISBN is also what stops the
-- daily author job from adding it again: the importer matches it to this book.

begin;

do $$
declare
  v_keep constant uuid := '24465c08-47da-412c-bc88-dc23faf5a09e'; -- Wings So Wicked
  v_dupe constant uuid := 'f9652d12-f1a0-4c26-a919-4435c8827b8c'; -- Wings So Wicked Special Edition
begin
  if not exists (select 1 from public.works where id = v_dupe) then
    raise notice 'Already merged; nothing to do.';
    return;
  end if;
  if not exists (select 1 from public.works where id = v_keep and title = 'Wings So Wicked')
     or not exists (select 1 from public.works where id = v_dupe and title = 'Wings So Wicked Special Edition') then
    raise exception 'These are not the two books this was written for; nothing changed.';
  end if;
  perform public.merge_works(v_keep, v_dupe);
end;
$$;

commit;

-- Check: one row, with both ISBNs, and the old address leading to it.
select w.id, w.title,
       (select array_agg(e.isbn_13 order by e.isbn_13) from public.editions e where e.work_id = w.id) as isbns,
       (select array_agg(r.old_id) from public.work_redirects r where r.work_id = w.id) as old_addresses
  from public.works w
 where w.id in ('24465c08-47da-412c-bc88-dc23faf5a09e', 'f9652d12-f1a0-4c26-a919-4435c8827b8c');
