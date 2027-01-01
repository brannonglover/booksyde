import Link from "next/link";

/** What joining agrees to. On sign-in too: Apple and Google make an account there if there isn't one. */
export function AgreeToTerms({ doing }: { doing: "joining" | "continuing" }) {
  // New tabs, so a half-filled form isn't lost.
  const link = "font-semibold text-accent underline-offset-4 hover:underline";
  return (
    <p className="text-center text-sm text-muted">
      By {doing}, you agree to our{" "}
      <Link href="/terms" target="_blank" className={link}>
        terms and house rules
      </Link>{" "}
      and{" "}
      <Link href="/privacy" target="_blank" className={link}>
        privacy policy
      </Link>
      .
    </p>
  );
}
