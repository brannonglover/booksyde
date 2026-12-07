import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { AppStoreRedirect } from "./app-store-redirect";

/*
 * booksyde.co/app: the link for ads and posts that promote the iPhone app. A
 * straight App Store link tells PostHog nothing (Apple drops UTM tags), so ads
 * point here instead: PostHog records the visit with its utm_* tags, then the
 * page sends the reader on to the App Store, carrying the campaign as Apple's
 * `ct` token so App Store Connect counts downloads per campaign too. The app is
 * iPhone-only for now, so Android and desktop visitors go to sign-up on the
 * website instead, with the same utm_* tags.
 *
 *   https://www.booksyde.co/app?utm_source=facebook&utm_medium=paid&utm_campaign=launch&utm_content={{ad.id}}
 */

export const metadata: Metadata = {
  title: "Get the app",
  description: "Booksyde for iPhone: find your next read by how you want to feel.",
  robots: { index: false },
};

export default function AppPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-[50vh] max-w-xl flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <AppStoreRedirect />
      </main>
      <SiteFooter />
    </>
  );
}
