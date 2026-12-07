-- The welcome letter: one email, once, right after a reader joins (see
-- apps/web/src/lib/welcome.ts). welcomed_at records that it went out, so the
-- web sign-up, the app's call and the daily sweep never send it twice.

alter table public.email_preferences add column welcomed_at timestamptz;

-- Everyone already here has long since been welcomed in person.
update public.email_preferences set welcomed_at = now() where welcomed_at is null;
