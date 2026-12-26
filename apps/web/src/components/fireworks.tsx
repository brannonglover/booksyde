import { burstArt } from "@booksyde/theme";

/**
 * A single firework in currentColor, sized in em (set font-size): New Year's
 * stand-in for the ❦ fleuron, and on the logo. Mobile draws the same burst
 * (apps/mobile/src/components/fireworks.tsx).
 */
export function FireworkBurst({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox={burstArt.viewBox}
      className={`size-[1em] ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={burstArt.strokeWidth}
      strokeLinecap="round"
    >
      <path d={burstArt.long} />
      <path d={burstArt.short} />
      <path d={burstArt.sparks} />
    </svg>
  );
}

/**
 * Fireworks and confetti along an edge (the art is /fireworks.svg, from
 * fireworksArt in @booksyde/theme). Takes its own 48px of height, so lay it
 * out where nothing else sits; shown only at New Year.
 */
export function FireworksStrip({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none hidden h-[48px] bg-[url(/fireworks.svg)] bg-[length:240px_48px] bg-[position:center_top] bg-repeat-x newyear:block ${className}`}
    />
  );
}
