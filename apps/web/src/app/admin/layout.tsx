import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { requireLibrarian } from "@/lib/author-access";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

/** The frame only; each page checks who's asking (requireAdmin, or requireLibrarian for books). */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6">
        <Suspense fallback={<div className="mb-10 h-9 border-b border-border" />}>
          <AdminNav />
        </Suspense>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

/** Librarians look after books; claims and reports are for admins. */
async function AdminNav() {
  const { role } = await requireLibrarian("/admin");
  const links = [
    ...(role === "admin"
      ? [
          { href: "/admin", label: "Author claims" },
          { href: "/admin/authors", label: "Verified authors" },
          { href: "/admin/updates", label: "Reported updates" },
        ]
      : []),
    { href: "/admin/books", label: "Books" },
  ];
  return (
    <nav aria-label="Admin" className="mb-10 flex gap-6 border-b border-border pb-4 text-sm font-semibold">
      {links.map((l) => (
        <Link key={l.href} href={l.href} className="hover:text-accent">
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
