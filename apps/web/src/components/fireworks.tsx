import { burstArt, newYear } from "@booksyde/theme";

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

/** One champagne flute, drawn about (0, 0): rim at -14, foot at 14. */
const flute = {
  bowl: "M-4-14C-4.4-6-3.6 1 0 2.5 3.6 1 4.4-6 4-14Z",
  wine: "M-4.1-9.5C-4-3-3 .9 0 2 3 .9 4-3 4.1-9.5Z",
  stem: "M0 2.5V14M-3.6 14H3.6",
};

/**
 * Two flutes of sparkling wine clinking at the rim, beside the logo at New
 * Year. The glass is in currentColor and the bubbles rise gently (they hold
 * still for readers who ask for less motion). Sized in em, so set font-size.
 */
export function ClinkingGlasses({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="4 -3 32 38" className={`h-[1em] w-[0.84em] ${className}`} fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* The clink. */}
      <path d="M20 3V-1.5M16.6 3.8 14.4.6M23.4 3.8 25.6.6" className="stroke-highlight" strokeWidth="1.3" />
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${20 + side * 7.6} 19) rotate(${side * -14})`}>
          <path d={flute.wine} fill={newYear.gold} />
          {[
            { cx: -1.4, cy: -1.5, delay: 0 },
            { cx: 1.3, cy: -3, delay: 0.9 },
            { cx: 0, cy: -0.5, delay: 1.7 },
          ].map((b) => (
            <circle
              key={b.cx}
              cx={b.cx}
              cy={b.cy}
              r="0.75"
              fill="#FFFDF6"
              className="motion-safe:animate-[bubble_2.6s_ease-in_infinite]"
              style={{ animationDelay: `${b.delay + (side + 1) * 0.25}s` }}
            />
          ))}
          <path d={flute.bowl} stroke="currentColor" strokeWidth="1.2" />
          <path d={flute.stem} stroke="currentColor" strokeWidth="1.2" />
        </g>
      ))}
    </svg>
  );
}
