"use client";

import { SfCheckmark, SfChevronDown } from "@tirbeo/design-tokens";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

/* ───────────────────────────────────────────────────────────────────────
   Dropdown — the accounts app picker, shared by every myprofile settings
   page. Same markup and class names as the accounts date-of-birth picker
   (dob-dropdown / dob-select-btn / dob-menu / dob-option / dob-check), so
   the two apps read as one product.

   The only difference is placement: the menu is fixed to the viewport so
   it never clips inside a scrolling settings column. It sits centered
   under its field, flips up when space runs short, and closes on outside
   tap, Escape or page scroll.
   ─────────────────────────────────────────────────────────────────────── */

export function Dropdown({
  label,
  placeholder,
  options,
  value,
  abbreviate,
  full: _full,
  align: _align,
  invalid,
  disabled,
  size = "md",
  onSelect,
}: {
  label: string;
  placeholder: string;
  options: { value: string; label: string }[];
  value: string;
  /** Month style: show the short name. */
  abbreviate?: boolean;
  /** Kept so the Edit profile call sites can stay unchanged. */
  full?: boolean;
  align?: "left" | "center" | "right";
  invalid?: boolean;
  disabled?: boolean;
  /** "lg" gives a taller field with larger text — used on Appearance. */
  size?: "md" | "lg";
  onSelect: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [float, setFloat] = useState<"down" | "up" | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const current = options.find((o) => o.value === value);

  const close = (refocus = true) => {
    setOpen(false);
    setFloat(null);
    if (refocus) requestAnimationFrame(() => triggerRef.current?.focus());
  };

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const list = listRef.current;
      const gap = 8;
      const edge = 8;
      const menuWidth =
        size === "lg"
          ? Math.min(window.innerWidth - edge * 2, Math.max(236, Math.min(rect.width, 280)))
          : Math.min(window.innerWidth - edge * 2, Math.max(168, Math.min(rect.width, 208)));
      if (list) list.style.width = `${menuWidth}px`;
      const menuHeight =
        list?.offsetHeight || Math.min(options.length * (size === "lg" ? 48 : 44) + 12, 264);
      const below = window.innerHeight - rect.bottom - gap - edge;
      const above = rect.top - gap - edge;
      const up = below < Math.min(menuHeight, 220) && above > below;
      const maxHeight = Math.max(132, Math.min(264, up ? above : below));
      const centered = rect.left + rect.width / 2 - menuWidth / 2;
      const left = Math.max(edge, Math.min(centered, window.innerWidth - menuWidth - edge));
      if (list) {
        list.style.top = up
          ? `${rect.top - gap - Math.min(menuHeight, maxHeight)}px`
          : `${rect.bottom + gap}px`;
        list.style.left = `${left}px`;
        list.style.maxHeight = `${maxHeight}px`;
      }
      if (float !== (up ? "up" : "down")) setFloat(up ? "up" : "down");
    };
    place();
    const onScroll = (e: Event) => {
      if (listRef.current?.contains(e.target as Node)) return;
      close(false);
    };
    window.addEventListener("resize", place);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", onScroll, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, size]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(true);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    requestAnimationFrame(() => {
      const item = listRef.current?.querySelector('[aria-selected="true"]') as HTMLElement | null;
      item?.focus({ preventScroll: true });
    });
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
     
  }, [open]);

  function move(e: React.KeyboardEvent<HTMLUListElement>) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const items = Array.from(
      listRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [],
    );
    if (!items.length) return;
    e.preventDefault();
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? items.length - 1
          : (at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    items[next]?.focus({ preventScroll: true });
  }

  return (
    <div className="dob-dropdown" ref={rootRef}>
      <button
        type="button"
        ref={triggerRef}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        className={
          "dob-select-btn" +
          (current ? "" : " is-empty") +
          (invalid ? " is-invalid" : "") +
          (size === "lg" ? " is-large" : "") +
          (open ? " is-open" : "")
        }
        onClick={() => (open ? close(true) : setOpen(true))}
        onKeyDown={(e) => {
          if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span>
          {current ? (abbreviate ? current.label.slice(0, 3) : current.label) : placeholder}
        </span>
        <SfChevronDown className={open ? "is-open" : undefined} />
      </button>

      {open ? (
        <ul
          data-float={float ?? undefined}
          style={float ? undefined : { visibility: "hidden" }}
          className={"dob-menu" + (size === "lg" ? " is-large" : "")}
          role="listbox"
          aria-label={label}
          ref={listRef}
          onKeyDown={move}
        >
          {options.map((o) => {
            const selected = o.value === value;
            return (
              <li key={o.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  tabIndex={-1}
                  className={"dob-option" + (selected ? " is-selected" : "")}
                  onClick={() => {
                    onSelect(o.value);
                    close(true);
                  }}
                >
                  <span>{o.label}</span>
                  {selected ? <SfCheckmark className="dob-check" /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
