-- Some Open Library bios and descriptions hold raw HTML: often a closing
-- "(<a href="…">Source</a>)" credit, which showed as literal text and, being one
-- long unbreakable string, pushed the author card past the edge of a phone
-- screen. The importer now drops it (cleanDescription in
-- packages/shared/src/queries/open-library.ts); this cleans what was already
-- stored, by the same rules. Real tags only: "x < y" and "<http://…>" are text.

update public.authors
   set bio = nullif(regexp_replace(
         regexp_replace(regexp_replace(regexp_replace(regexp_replace(bio,
           '\(\s*<a\M[^>]*>\s*source.*$', '', 'i'),
           '\s*</p>\s*', E'\n\n', 'gi'),
           '<br\s*/?>', E'\n', 'gi'),
           '</?[a-z][a-z0-9]*(\s[^<>]*)?/?>', '', 'gi'),
         '^\s+|\s+$', '', 'g'), '')
 where bio ~* '</?[a-z][a-z0-9]*(\s[^<>]*)?/?>';

update public.works
   set description = nullif(regexp_replace(
         regexp_replace(regexp_replace(regexp_replace(regexp_replace(description,
           '\(\s*<a\M[^>]*>\s*source.*$', '', 'i'),
           '\s*</p>\s*', E'\n\n', 'gi'),
           '<br\s*/?>', E'\n', 'gi'),
           '</?[a-z][a-z0-9]*(\s[^<>]*)?/?>', '', 'gi'),
         '^\s+|\s+$', '', 'g'), '')
 where description ~* '</?[a-z][a-z0-9]*(\s[^<>]*)?/?>';
