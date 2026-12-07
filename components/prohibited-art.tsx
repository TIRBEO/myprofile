"use client";

/* The picture these closure screens lead with: a real no-entry sign behind
   chain-link, cropped wide and framed like a plate. It is a photograph, not
   a drawing — public/prohibited.jpg — so the page has a human-made image at
   the top instead of an illustration the layout has to explain.

   The face stays separate, at the top of the statement. The plate answers
   "what kind of stop is this", not "whose account is it" — one thing per
   frame. */


export function ProhibitedArt({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={
        "relative mx-auto block w-full max-w-[460px] overflow-hidden rounded-2xl border border-hairline bg-surface-2 shadow-[var(--shadow-card)] " +
        (className ?? "")
      }
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a local 120 KB
          photograph; the Image optimizer would add a function for no gain. */}
      <img
        src="/prohibited.jpg"
        alt=""
        width={1200}
        height={800}
        loading="eager"
        decoding="async"
        className="aspect-[16/9] w-full object-cover"
      />
      {/* The frame's own vignette keeps the red sign from fighting the blue
          button below it, and gives the headline an edge to sit against. */}
      <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-bg/60 via-transparent to-transparent" />
    </span>
  );
}
