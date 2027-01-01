/**
 * Product analytics event names (PostHog), shared by the website and the app so
 * both send the same spelling and the dashboard counts them together. Each app
 * adds `platform` ("web" or "ios"/"android") to tell them apart.
 */
export const AnalyticsEvent = {
  /** Once a password or email-code sign-in succeeds. */
  SignedIn: "signed_in",
  /** When a new account gets its first session. */
  SignedUp: "signed_up",
  JoinFreeClicked: "join_free_clicked",
  /** The first tap into the sign-up form (name or email), once per visit to the form. */
  SignUpStarted: "sign_up_started",
  /**
   * App: the sign-up form emailed a code. Supabase makes the account at this point, so
   * a new user in Supabase without a signed_up event asked for a code and never entered it.
   * (The website's form submit is caught by autocapture instead.)
   */
  SignUpCodeSent: "sign_up_code_sent",
  DiscoverClicked: "discover_clicked",
  ClubsClicked: "clubs_clicked",
  MoodChipClicked: "mood_chip_clicked",
  /** A reader saying how a book felt (one mood; up to three per book). */
  MoodVoted: "mood_voted",
  MoodUnvoted: "mood_unvoted",
  /** A search the reader settled on (not every keystroke). */
  SearchPerformed: "search_performed",
  /** App: a "we found your book" note on the home screen, opened or put away (`action`: "open" or "dismiss"). */
  FoundBookAnswered: "found_book_answered",
  /** The librarian answered a description (`automatic`: search asked by itself; `suggestions`: how many books came back; `kind`: "remembering" a book or "wanting" one; `tags`: moods or genres picked). */
  LibrarianAnswered: "librarian_answered",
  /** A book put on a shelf, or moved between shelves (want to read → reading → read). */
  BookShelved: "book_shelved",
  BookUnshelved: "book_unshelved",
  /** A reader's stars and/or note on a book (`rating`, `has_note`, `first` for a new review). */
  BookReviewed: "book_reviewed",
  BookReviewRemoved: "book_review_removed",
  /** A visitor's books, shelved before they joined, moved onto their new account. */
  GuestShelfSaved: "guest_shelf_saved",
  /** Following a reader (a request, for a private profile). */
  ReaderFollowed: "reader_followed",
  /** A line in the home page's "What your friends are reading" (`target`: "book" or "reader"). */
  FriendReadClicked: "friend_read_clicked",
  /** The "find readers" box shown there when it's empty (`target`: "search", "clubs", or "suggestion" for opening a suggested reader's profile). */
  FindReadersUsed: "find_readers_used",
  /** Following an author, to hear about their new books and news. */
  AuthorFollowed: "author_followed",
  AuthorUnfollowed: "author_unfollowed",
  /** Someone chose an author to claim, or to ask for a new one (`new_author`). */
  AuthorClaimStarted: "author_claim_started",
  AuthorClaimSubmitted: "author_claim_submitted",
  /** Sent for the claimant, when an admin approves. */
  AuthorClaimApproved: "author_claim_approved",
  /** The first save that leaves the page with a photo, a biography and a link. */
  AuthorProfileCompleted: "author_profile_completed",
  /**
   * An author's page or book copied, shared or downloaded to share (`method`: "copy", "share", "qr", "graphic"
   * or "badge", `location`, and `work_id` for a book).
   */
  AuthorProfileShared: "author_profile_shared",
  /** Someone arrived through an author's own link (`author_id`, `page`: "author" or "book"). */
  AuthorPromotionClicked: "author_promotion_clicked",
  /** A new account whose reader came through an author's own link (`author_id`). */
  AuthorReferredSignup: "author_referred_signup",
  /** An author asked us to add or correct a book (`kind`: "new_book" or "correction", `upcoming` when it isn't out yet). */
  AuthorBookSubmitted: "author_book_submitted",
  /** An author published an update (`kind`, `has_book`, `has_picture`, `told`: how many followers' inboxes it reached). */
  AuthorAnnouncementPublished: "author_announcement_published",
  /** A reader asked to be told when a book comes out. */
  AuthorReleaseReminderEnabled: "author_release_reminder_enabled",
  /** A notice opened from the inbox (`kind`). */
  NotificationOpened: "notification_opened",
  /** A "start a club" button or starter idea on the Clubs page (`location`, and `idea` for a starter). */
  StartClubClicked: "start_club_clicked",
  /** Once a new club exists. */
  ClubCreated: "club_created",
  /** An owner deleting their club. */
  ClubDeleted: "club_deleted",
  /** An owner or moderator copied or shared a club's invite link (`method`: "copy" or "share"). */
  ClubInviteShared: "club_invite_shared",
  /** An owner or moderator reset a club's invite link, so old ones stop working. */
  ClubInviteReset: "club_invite_reset",
  /** A reader joined a club through an invite link. */
  ClubJoinedFromInvite: "club_joined_from_invite",
  /** The home page's year in books shared or kept as a picture (`method`: "share", "save" or "copy_caption"; `year`, `books`; the app adds `caption`, whether the words went too). */
  YearInBooksShared: "year_in_books_shared",
  /** Per batch of a Goodreads import (a big library arrives in several). */
  GoodreadsBatchImported: "goodreads_batch_imported",
  /** A story in "This week in books" (a chart move or a new release). */
  NewsClicked: "news_clicked",
  /** A "buy it on…" affiliate link on a book's page: `store` is "bookshop.org", "amazon" (website only) or "author" (a link the author added), `opens` is "book" or "search". */
  BuyLinkClicked: "buy_link_clicked",
  /** Website: the /app page, on its way to the App Store (see apps/web/src/app/app/route.ts). */
  AppStoreClicked: "app_store_clicked",
} as const;

export type AnalyticsEventName = (typeof AnalyticsEvent)[keyof typeof AnalyticsEvent];

/**
 * The app's sign-up form asks how the reader found Booksyde. Apple doesn't tell
 * us which ad led to an install, so this answer is how app sign-ups are tied to
 * a campaign. Saved as `heard_about` on the signed_up event and the person.
 */
export const HEARD_ABOUT_OPTIONS = [
  { value: "facebook_instagram", label: "Facebook or Instagram" },
  { value: "tiktok", label: "TikTok" },
  { value: "app_store", label: "Browsing the App Store" },
  { value: "friend", label: "A friend" },
  { value: "search", label: "Google or another search" },
  { value: "other", label: "Somewhere else" },
] as const;

export type HeardAbout = (typeof HEARD_ABOUT_OPTIONS)[number]["value"];
