/** The verified author's mark: a gilt seal with a tick. Sits beside a name and scales with it. */
export function VerifiedBadge({ className = "size-[0.7em]" }: { className?: string }) {
  return (
    <span role="img" aria-label="Verified author" title="Verified author" className="ml-[0.25em] inline-block align-baseline not-italic">
      <svg aria-hidden viewBox="0 0 24 24" className={`inline-block ${className}`}>
        <path
          className="fill-gilt"
          d="M12 1.5l2.6 2 3.2-.3 1.2 3 2.8 1.6-.7 3.2 1 3-2.5 2.1-.7 3.2-3.2.4L13.4 22 12 21.4l-1.4.6-2.3-2.3-3.2-.4-.7-3.2L1.9 14l1-3-.7-3.2L5 6.2l1.2-3 3.2.3z"
        />
        <path d="M7.6 12.2l3 3 5.8-6" fill="none" stroke="#FFFDF6" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}
