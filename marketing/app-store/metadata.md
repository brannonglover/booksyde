# App Store Connect text

Paste each block as is. Limits are App Store Connect's. Counts are checked with
`python3 marketing/app-store/check-metadata.py`.

## Promotional text (170 max)

Can be changed any time without a new app review, so it's the place for seasonal or timely lines.

```
Find your next read by how you want to feel. Track every book you read, see a book's vibe before you start, and talk it over in spoiler-free book clubs.
```

## What's New (4000 max)

For 1.16.0. Rewrite it for each release.

```
Hear from the authors you love.

- Your 2026 in books: look back at everything you finished, then share a picture of it.
- Friends' reading: see what the people you follow are reading, right on Home.
- Verified authors: look for the gold badge on authors who run their own page. You'll find their updates there, along with where to follow them.
- Notifications: tap the bell on Home for updates from authors you follow and their new books. You choose what arrives, and what we email you.
- Worth waiting for: see books on their way in Discover, and ask us to remind you the day one comes out.
- Authors you follow: everyone in one list, from your bookplate.
- From the author: some book pages now link to the author's own shops, for things like signed copies.
- Report and block: report a review, club post or profile that breaks the rules, and block readers you'd rather not see. They won't be told.
```

## Description (4000 max)

```
Booksyde is a warm, social home for readers. Keep track of everything you read, find your next favorite by mood, and read along with friends without a single spoiler.

FIND BOOKS BY HOW THEY FEEL
Some nights you want cozy. Some nights you want can't-sleep tense. Browse by mood (adventurous, cozy, dark, emotional, funny, hopeful, mysterious, reflective or tense) or by genre, trope and pace. Search by title, author, ISBN or just a feeling. We forgive typos.

KNOW THE VIBE BEFORE YOU START
Every book page tells you how it feels: best enjoyed under a blanket with a pot of tea, or with tissues within reach. Readers vote on the moods each book gave them, so the picture gets truer the more people read.

EVERY BOOK YOU READ, IN ONE PLACE
- Shelve books as Want to read, Reading, Read or Did not finish
- Log the page you're on and watch your progress fill in
- See how many books and pages you've finished this year
- Pick up right where you left off from the home screen

READ ALONG WITH FRIENDS
Start a book club, or a quiet buddy read for two. Make it open or private, line up what you're reading next with start and finish dates, and see where everyone is in the book. Tag a post with the page it talks about and readers who haven't got there yet won't see it until they do.

DISCOVER WHAT TO READ NEXT
- Picks pulled from the books on your shelves
- What other readers keep reaching for
- This week in books: new bestsellers, prize winners and screen adaptations
- Follow your favorite authors for their updates and new books
- Get a reminder the day a book you're waiting for comes out
- Follow other readers, or keep your profile private

MADE FOR READERS
Booksyde is free. No ads, and we never sell your reading history. Works beautifully on iPhone and iPad, in light or dark mode.

Settle in with your next favorite book.
```

## Keywords (100 max, comma-separated, no spaces)

Leaves out words already in the app name and other apps' trademarks (Apple rejects those).

```
reading tracker,book club,reading log,tbr,mood,cozy,book list,reader,novel,fantasy,romance,shelf
```

## Support URL

```
https://www.booksyde.co/support
```

Help page with the support@booksyde.co contact and common questions
(`apps/web/src/app/support/page.tsx`). Live once deployed to production.

## Privacy Policy URL (App Privacy section)

```
https://www.booksyde.co/privacy
```

`apps/web/src/app/privacy/page.tsx`. Live once deployed to production.

## App Review Information

**Sign-in required:** on. **User name:** the review account's email (@juniper_hale on
Booksyde). **Password:** from your password manager. Neither is stored in this repo.

The account was filled by `demo/seed.py`. Remove it after approval with
`demo/cleanup.py juniper_hale --yes` (see the top of that file).

**Notes:** paste the block from [review-notes.md](review-notes.md), which answers
Apple's Guideline 2.1 questions and has the screen-recording checklist.

## Marketing URL

```
https://www.booksyde.co
```
