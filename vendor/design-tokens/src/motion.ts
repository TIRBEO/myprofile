import gsap from "gsap";

/* Tirbeo's shared toggle motion. Every switch, consent box and theme control
   plays the same physics, so changing a setting feels like one system rather
   than five separate widgets. */
const reduced = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** The switch travelled either way; the knob leads, the track follows.
 *  `edge` is the track's inner padding, so the same physics fits every
 *  switch size in the fleet. */
export function animateSwitchKnob(el: Element | null, on: boolean, edge = 2) {
  if (!el || reduced()) return;
  const track = el.parentElement;
  const travel =
    track && track.clientWidth && el.clientWidth
      ? track.clientWidth - el.clientWidth - edge * 2
      : 20;
  const off = edge;
  const end = edge + travel;
  gsap.killTweensOf(el);
  gsap.fromTo(
    el,
    { x: on ? off : end, scaleX: 0.82 },
    { x: on ? end : off, scaleX: 1, duration: 0.52, ease: "elastic.out(1, 0.55)" },
  );
}

/** Tick lands with a pop; clearing it drops away quietly. */
export function animateCheck(el: Element | null, checked: boolean) {
  if (!el || reduced()) return;
  gsap.killTweensOf(el);
  if (checked) {
    gsap.fromTo(
      el,
      { scale: 0.35, opacity: 0, rotate: -18 },
      { scale: 1, opacity: 1, rotate: 0, duration: 0.38, ease: "back.out(2.4)" },
    );
  } else {
    gsap.to(el, { scale: 0.4, opacity: 0, duration: 0.16, ease: "power2.in" });
  }
}

/** Theme glyph swaps with a quick rotate-and-settle, never a hard cut. */
export function animateThemeIcon(el: Element | null) {
  if (!el || reduced()) return;
  gsap.killTweensOf(el);
  gsap.fromTo(
    el,
    { rotate: -75, scale: 0.55, opacity: 0 },
    { rotate: 0, scale: 1, opacity: 1, duration: 0.44, ease: "back.out(2)" },
  );
}

/** A screen's column arrives as one gesture: each plate lifts into place a
 *  beat after the one above it. Runs once, then leaves no inline styles. */
export function animateFormReveal(root: Element | null) {
  if (!root || reduced()) return;
  const items = Array.from(root.children).filter((el) => (el as HTMLElement).offsetParent !== null);
  if (!items.length) return;
  gsap.fromTo(
    items,
    { opacity: 0, y: 16 },
    {
      opacity: 1,
      y: 0,
      duration: 0.5,
      stagger: 0.055,
      ease: "power3.out",
      clearProps: "opacity,transform",
    },
  );
}
