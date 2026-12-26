-- Cover, description and year for The Wonderful Adventures of Nils.
--
-- NOT a migration: a record of a fix already applied to the hosted catalogue
-- on 25 Dec 2026 (through the REST API). Safe to run twice.
--
-- It was added from a bare Open Library record of a 1950 edition. First
-- published in Swedish in 1906.

update public.works
   set title = 'The Wonderful Adventures of Nils',
       first_published_year = 1906,
       description = 'Nils Holgersson is lazy, unkind to the farm animals and far too pleased with himself, until he torments an elf and is shrunk to the size of a thumb. Clinging to the neck of the family''s white gander, he is swept up with a flock of wild geese and carried the length of Sweden. Along the way he can understand what the animals say, and he has to earn their trust if he wants to go home a boy again.',
       cover_url = 'https://books.google.com/books/content?id=EpHl0AEACAAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api&fife=w800-h1200',
       cover_source = 'manual'
 where open_library_id = 'OL38796311W';
