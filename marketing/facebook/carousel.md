# Facebook / Instagram carousel ad

Five 1080×1080 cards in `carousel/card-1.png` … `card-5.png`, built from `carousel.html`.
Re-render after edits (no Chrome needed, uses WebKit):

```bash
swiftc -O marketing/facebook/render.swift -o /tmp/render
for n in 1 2 3 4 5; do /tmp/render "marketing/facebook/carousel.html#$n" marketing/facebook/carousel/card-$n.png; done
```

## Primary text

Your reading life, all in one place. 📚

Booksyde keeps track of what you want to read, what you're reading, and what you've finished. Start a book club or buddy read where spoilers stay hidden past your page, find your next book by how you want it to feel (cozy, mysterious, can't-sleep tense), and bring your Goodreads shelves along.

Free on iPhone. 👇

**Short version (for placements that truncate):**
Track what you read and read it with friends. Free on iPhone. 📚

## Personal account post (same 5 images)

I made a thing! 📚

For a while now I've been building Booksyde, an app for readers. It keeps track of everything you're reading, want to read, and have finished, and it's built for reading with other people: start a book club or a buddy read, and comments past your page stay hidden so nobody spoils the ending. When you're between books, you can even search by mood: cozy, mysterious, or "I'm staying up way too late to finish this." And if you're on Goodreads, you can bring your whole library over.

It's free on iPhone, and it's finally out: https://www.booksyde.co/app?utm_source=facebook&utm_medium=social&utm_campaign=personal_post

If you're a reader, I'd love for you to try it and tell me what you think, good or bad. And if you like it, an App Store review or a share would mean a lot. 💛

**Shorter version:**
I built an app! 📚 Booksyde tracks what you read and lets you read along with friends, with book clubs that hide spoilers past your page. It's free on iPhone, and I'd love for you to try it: https://www.booksyde.co/app?utm_source=facebook&utm_medium=social&utm_campaign=personal_post

## Per-card headline + description

| Card | Image | Headline (≤40 chars) | Description |
| --- | --- | --- | --- |
| 1 | Hook + feature chips | Track what you read | Free on iPhone |
| 2 | Shelves screen | Every book, in one place | Want to read, reading, read |
| 3 | Club talk screen | Book clubs, minus the spoilers | Hidden until you reach that page |
| 4 | Search screen | Find books by how you want to feel | Cozy, mysterious, can't-sleep tense |
| 5 | Goodreads import + App Store badge | Bring your Goodreads shelves | Free on the App Store |

## Settings

- **Objective, and what it means for tracking:**
  - **Traffic (recommended, so PostHog sees the ad):** Call to action **Download**. Link on every card:
    `https://www.booksyde.co/app?utm_source=facebook&utm_medium=paid&utm_campaign=launch_carousel&utm_content={{ad.id}}`
    (Meta fills in `{{ad.id}}`). Display link: booksyde.co. PostHog's "Paid ads" charts count each click, and the "App ads" charts show the hand-off to the App Store.
  - **App Install:** Meta requires the bare App Store link (https://apps.apple.com/app/booksyde/id6836997728), so PostHog can't see the click. Installs show in Ads Manager and, by campaign, in App Store Connect only.
- Either way, app sign-ups answer "How did you find Booksyde?", which PostHog's "App sign-ups by source" chart counts.
- Turn **off** “Automatically show the best performing cards first” so the hook stays card 1.
