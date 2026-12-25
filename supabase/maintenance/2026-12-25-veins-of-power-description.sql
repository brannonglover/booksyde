-- Give Veins of Power (Becky Jane Fox, 2026) a description.
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue
-- on 25 Dec 2026 (through the REST API). Safe to run twice.
--
-- Open Library has none for it (OL45956111W). Written for Booksyde from the
-- plot details on its NetGalley, Risingshadow and Barnes & Noble pages. Not to
-- be confused with Mica De Leon's Veins of Power (2024, OL38682524W).

update public.works
   set description = 'Lyra Bloom grew up in the Outerlands, a poor and lawless place where a sharp tongue is useful and unstable magic is not. When one mistake turns fatal, she is captured at the border and forced into service in the Citadel, the powerful academy-city at the heart of a divided world.' || E'\n\n' ||
         'To survive it, she has to outlast hostile students and dangerous politics while learning to control the magic she barely understands. With dragons in exile and rebellion stirring, the Citadel would like to make a weapon of her. Lyra could just as easily be the spark that sets it alight.' || E'\n\n' ||
         'A slow-burn fantasy romance, and the first book in the Threads of the Fifth Realm series.'
 where id = 'c5502f9c-1f22-415e-bfeb-87b282a0c42d'
   and description is null;
