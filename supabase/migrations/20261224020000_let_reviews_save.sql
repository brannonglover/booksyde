-- Saving a review failed for every reader with "permission denied for table
-- reviews". The app and website save with an upsert, and the API writes that as
-- "on conflict do update set" every column it was sent, user_id and work_id
-- included. Postgres checks those permissions even when there's no conflict, and
-- readers could only update the rating, note and spoiler columns.
--
-- Let them name the two columns, and keep a review tied to its reader and book.

create function public.keep_review_owner_and_work()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id or new.work_id is distinct from old.work_id then
    raise exception 'A review can''t be moved to another reader or book' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Only for readers: merging duplicate works moves reviews with its own rights.
create trigger reviews_keep_owner_and_work
  before update of user_id, work_id on public.reviews
  for each row
  when (current_user in ('anon', 'authenticated'))
  execute function public.keep_review_owner_and_work();

grant update (user_id, work_id) on public.reviews to authenticated;
