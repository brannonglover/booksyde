# App Review notes — answers to Guideline 2.1 (Information Needed)

Paste everything between the two rules into **App Store Connect → App Review
Information → Notes**. The field takes 4000 characters, and this block fits
(check with `python3 marketing/app-store/check-metadata.py`). Upload the screen
recording under **Attachment** in the same section (see the recording checklist
at the end of this file).

**Before you submit, what this text depends on:**
- **Reporting and blocking** (section 6). Apply `20270102000000_reports_and_blocks.sql`
  to Supabase, deploy the website, then build the app, in that order.
- **Rules readers agree to.** Guideline 1.2 also expects terms that say objectionable
  content and abusive readers aren't tolerated. Booksyde has no terms or rules page yet.

---

1. SCREEN RECORDING
Attached in App Review Information, recorded on an iPhone on the latest iOS. It shows browsing and searching books by mood, a book's page, creating an account, shelving a book and logging progress, a book club with a hidden spoiler, deleting an account, and signing in with the demo account below.

2. PURPOSE AND AUDIENCE
Booksyde is a free app for readers. You keep track of the books you read (Want to read, Reading, Read, Did not finish) and the page you're on, find books by how they feel (cozy, tense, hopeful), and read along with friends in book clubs where posts about pages you haven't reached stay hidden. It's for adult and teen readers.

3. HOW TO USE IT
January 1-7, a short New Year greeting plays on first launch. Tap to close it.

No sign-in is needed: Home, Search, Discover and book pages work signed out, and "Want to read" keeps a book on the phone until the reader joins. Tap a mood under "Browse by mood" in Search, or open any book to see "The vibe".

Demo account: tap "Sign in" at the top of Home and use the email and password in Sign-In Information (username @juniper_hale). The account already has books on its shelves and belongs to a private club:
- Home: "Continue reading" shows three books in progress. Tap "Update page" to log progress.
- Shelves: the reader's books and progress.
- Clubs: open "Sunday Night Readers". In "The talk", two posts are hidden because they discuss pages past the reader's page (312). Under "Where are you?", change the page to 400 and tap Save to reveal one.

Registration: "Join free" asks for a name and email, then the 6-digit code we email. No password is needed.

Account deletion: tap your initial at the top of Home, then "Edit your bookplate", and scroll to "Delete your account". It asks for confirmation, then permanently deletes the account, its shelves, posts, follows and profile photo, and signs out.

4. EXTERNAL SERVICES
- Supabase: accounts, the database, and storage for profile photos.
- Vercel: hosts booksyde.co and the API the app uses for account deletion.
- Resend: our emails (sign-in codes, monthly book ideas, author news, release reminders). Optional ones can be turned off in Notification settings, on the profile.
- PostHog: counts which screens and features are used, linked to the account once signed in. Not used for advertising.
- Open Library, Google Books and Wikidata: book details, covers and author information.
- The New York Times Books API: bestseller lists in "This week in books".
- Anthropic (Claude): runs on our server to suggest a book's starting moods from its title and description. It never receives anything about readers.
No in-app purchases, ads, or tracking across other companies' apps or websites.

5. REGIONS
The app works the same in every region, in English. Bestseller lists are the New York Times' (US).

6. REGULATED OR THIRD-PARTY MATERIAL
Not in a regulated industry. Book covers, titles and descriptions come from Open Library and Google Books and identify the books, as in a bookstore. Bestseller rankings are credited to the New York Times.

User-generated content: readers can write a bio, add a photo, review books and post in book clubs. Profiles and clubs can be private. Club owners and moderators can delete any post in their club.
- Author updates: authors we've verified by hand can post on their page. Each post has a Report link, and we can hide it.
- Report: tap ··· on a club post or review (or "Report or block" on a profile), then Report and a reason. The item is hidden from that reader at once and our team is emailed. We review reports within 24 hours and remove content, or its author, if it breaks our rules.
- Block: the same menus. The blocked reader's posts, reviews and shelves are hidden, follows between you end, and neither can follow the other. Unblock under "Blocked readers" on your profile.
To try it: in "Sunday Night Readers", tap ··· on another reader's post.
Contact: support@booksyde.co or booksyde.co/support.

---

## Recording checklist (for you, before submitting)

Record on a physical iPhone running the latest iOS, using the build you're
submitting (install it from TestFlight). Use Control Center → Screen Recording.
The recording must **start with launching the app** from the Home Screen.

1. Launch Booksyde from the Home Screen and let the splash finish.
2. **Browse signed out:** Search → tap **Cozy** under Browse by mood → open a book
   and scroll to **The vibe**.
3. **Registration:** tap **Join free**, enter a name and a throwaway address you can
   read (for example a `+review` alias), tap **Email me a code**, and type in the
   6-digit code from the email.
4. Shelve a book as **Reading** and log a page with **Update page**.
5. **Delete account** on that throwaway account: your initial → **Edit your
   bookplate** → **Delete your account**. Show the confirmation and the signed-out
   home coming back.
6. **Login:** tap **Sign in** and use the demo account (@juniper_hale). Show
   **Continue reading**, then **Clubs → Sunday Night Readers → The talk**, the two
   hidden posts, and revealing one by setting the page to 400.
7. Set the page back to **312** and tap Save, so the reviewer sees the same thing.

Use the throwaway account for steps 3–5 so the demo account still exists when the
reviewer uses it.

Before you submit:
- In Supabase **Authentication → Users**, check that the demo account exists and
  is confirmed, and that the password in App Store Connect works (step 6 checks it).
- If the demo account was deleted or its data changed, rebuild it: delete what's
  left with `demo/cleanup.py juniper_hale --yes`, sign up again with the emailed
  code, give it a password with **Forgot password?** on booksyde.co/sign-in (new
  accounts have none, and App Review needs one), and run `demo/seed.py <username>`.
  Update the username in section 3 if it changes.
- Enter the email and password under **App Review Information → Sign-in required**.
- Check that the build you attach includes **Delete your account** and the **···**
  Report / Block menus.
- In App Store Connect's **App Privacy** answers, check that what PostHog collects is
  listed as linked to the reader, for analytics (usage, and email as an identifier).
- If an earlier review reported or blocked anything with the demo account, those rows
  go when you rebuild it (they're deleted with the account).
