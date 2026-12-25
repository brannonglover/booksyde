-- Tidy The Light Between Oceans after importing it.
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue
-- on 24 Dec 2026 (through the REST API). Safe to run twice.
--
-- Imported through importOpenLibraryWork from OL17708594W (the fullest of
-- several duplicate Open Library records), which had a lowercase title and a
-- cataloguer's note for a description.

update public.works
   set title = 'The Light Between Oceans',
       description = 'Tom Sherbourne comes home from the First World War and takes a job as lighthouse keeper on Janus Rock, a remote island off the coast of Western Australia. He and his wife, Isabel, build a life there alone, marked by the children they have lost.' || E'\n\n' ||
         'Then a rowing boat washes ashore carrying a dead man and a living baby. Isabel wants to keep the child; Tom, who lives by the rules of the light, knows they should report it. What they decide will reach far beyond the island.'
 where id = '5af67351-5090-4f21-9bfb-9396c5594735';
