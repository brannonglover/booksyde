-- The edition a "Buy it on Bookshop.org" link opens, once someone has seen its
-- page there. Kept apart from editions.isbn_13, which is often a printing or
-- translation Bookshop doesn't carry (their page is then a 404). Without one,
-- the link searches Bookshop for the title and author instead.
-- Set by hand: npm run bookshop (apps/web/scripts/bookshop-links.mts).
alter table public.works add column bookshop_isbn text
  check (bookshop_isbn ~ '^97[89][0-9]{10}$');
