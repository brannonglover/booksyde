-- Tidy A Calamity of Souls (David Baldacci, 2024) after importing it.
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue
-- on 25 Dec 2026 (through the REST API). Safe to run twice.
--
-- Imported through importOpenLibraryWork from OL37622958W, the fullest of
-- several duplicate records. It had lost the "A" from its title and had no
-- description, and Google Books' cover was a "Final cover to come" placeholder.
-- 'manual' keeps the cover backfill from bringing that back.

update public.works
   set title = 'A Calamity of Souls',
       cover_url = 'https://covers.openlibrary.org/b/id/14574039-L.jpg',
       cover_source = 'manual',
       description = 'Freeman County, Virginia, 1968. Jerome Washington, a Black Vietnam veteran, is found with the bodies of the wealthy white couple he works for, and in a fiercely segregated town that is all the proof most people need.' || E'\n\n' ||
         'Jack Lee, a local white lawyer, takes on his defense. He is soon joined by Desiree DuBose, a formidable Black attorney with far more experience of this kind of fight. They are wary of each other from the start, but with a man’s life at stake and much of the county against them, they will have to learn to work side by side.' || E'\n\n' ||
         'A courtroom drama about race, justice and the price of standing up for both.'
 where id = '343cf776-2bf3-4d1c-8430-57b14ccc2e70';
