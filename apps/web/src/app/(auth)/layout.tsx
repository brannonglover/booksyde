import type { Metadata } from "next";
import type { ReactNode } from "react";

// Sign-in plumbing isn't worth ranking, and its ?next= variants read as duplicates.
export const metadata: Metadata = { robots: { index: false, follow: true } };

export default function AuthLayout({ children }: { children: ReactNode }) {
  return children;
}
