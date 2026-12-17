# Facebook post: the site was slow Dec 9–12 because of bots; it's fixed (December 2026)

Three images, all built from `back.html`, for one multi-photo post. Upload them in this order so Facebook shows the portrait large and the two squares beside it:

1. `back/back-1-portrait.png` (1080×1350): "Sorry for the slow pages. We're back." with today's home page and the home page load time (45s during the flood, 0.6s after the fix)
2. `back/back-2-what.png` (1080×1080): what happened, as a three-step timeline
3. `back/back-3-safe.png` (1080×1080): accounts were never at risk, and what to retry

## Where the facts come from

From the incident work on 2026-12-12 (the "PostHog analytics tracking" session) and the reader email that went to all 9 readers the same day (`apps/web/scripts/announcements/2026-12-site-slowdown.ts`):

- From about Dec 9–10, automated traffic sent thousands of searches to book search (`/search`). The database ran out of room, and pages often wouldn't load: the home page took 40–45 seconds or never finished.
- On the morning of Dec 12, a Vercel firewall rule ("Challenge search") started putting a security check in front of `/search`, and the database was restarted. The rule challenged 3,220 requests in its first few minutes. After the fix the home page loaded in 0.6s.
- The bots only ran searches, which don't need an account. They didn't get into accounts or personal information.
- Google isn't affected: the rule covers only `/search`, which `robots.txt` already keeps out of Google. Book and author pages are untouched.

Checked again on 2026-12-12: home 1.0s, Discover 0.2s, sign-up 0.2s, a book page 0.6s. Search loads normally in a real browser, and a plain script gets the checkpoint.

The text says "bots", not "an attack", because nothing showed anyone targeting Booksyde on purpose. It doesn't name Vercel or Supabase.

## Post

📚 A quick note from Booksyde, and an apology.

If you visited Booksyde between about December 9 and the morning of December 12, you may have found pages that took ages to load, or didn't load at all. We're sorry about that. Here's what happened.

🤖 A big wave of automated traffic (bots, not people) started sending thousands of book searches to the site at once. Answering all of them used up our database, which left little room for real readers.

🛑 On December 12 we put a check in front of book search that stops bots before they reach the database. It turned away more than 3,000 bot requests in its first few minutes. Pages now load in under a second again.

🔒 Your account and your shelves were never at risk. The bots were only running searches, which anyone can do without signing in. They didn't get into accounts or personal information.

↻ If you tried to join, shelve a book or post in a club during those days and it didn't go through, please give it another try. Real readers pass the new check on their own, so there's nothing you need to do.

Thanks for your patience, and happy reading. 💛
👉 https://www.booksyde.co/?utm_source=facebook&utm_medium=social&utm_campaign=back_to_speed

Questions? Comment below or write to support@booksyde.co.

#Booksyde #BookLovers #ReadingCommunity

## Shorter version

Booksyde was slow Dec 9–12 because a wave of bots flooded book search. It's fixed: a new check stops them before they reach the database, and pages load in under a second again. Your account and shelves were never at risk. Sorry for the trouble, and thanks for your patience! 📚 https://www.booksyde.co/?utm_source=facebook&utm_medium=social&utm_campaign=back_to_speed

## First comment (optional)

If anything still seems off, tell us here and we'll look into it. Now, what are you reading this weekend? 📖
