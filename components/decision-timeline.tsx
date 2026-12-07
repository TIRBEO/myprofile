"use client";

/* ═══════════════════════════════════════════════════════════════════
   The account's side of a decision, as a feed

   Some pages are a record of what the account did and when — a decision,
   a request for review, the answer that followed. Printed as a stack of
   labelled rows they read like a form; printed as a thread with the
   account's face at the top they read the way the person lived it: one
   thing, then the next, then the answer.

   A vertical rail holds the entries. The first one carries the face; the
   rest carry a small dot in the tone of the event, so the eye can find
   "waiting" and "answered" without reading the words first.
   ═══════════════════════════════════════════════════════════════════ */

import { cn } from "@/components/ig-ui";
import { ProfilePicture } from "@/components/profile-picture";
import { useProfile } from "@/lib/profile";

type Tone = "neutral" | "warn" | "danger" | "ok";

export type TimelineEntry = {
  id: string;
  title: string;
  body?: React.ReactNode;
  at?: React.ReactNode;
  tone?: Tone;
};

const DOT: Record<Tone, string> = {
  neutral: "bg-muted/45",
  warn: "bg-warn-text",
  danger: "bg-danger-text",
  ok: "bg-success-text",
};

export function DecisionTimeline({
  entries,
  label = "How this happened",
  className,
}: {
  entries: TimelineEntry[];
  label?: string;
  className?: string;
}) {
  const profile = useProfile();
  if (!entries.length) return null;

  return (
    <section className={cn("mt-8 border-t border-divider pt-5", className)}>
      <h2 className="text-footnote font-semibold tracking-[0.06em] text-muted uppercase">{label}</h2>

      <ol className="relative mt-4">
        {/* The rail starts under the first face and ends at the last dot, so
            it never trails off into empty page. */}
        <span
          aria-hidden
          className="absolute top-5 bottom-5 left-[17px] w-px bg-divider"
        />

        {entries.map((entry, index) => {
          const tone = entry.tone ?? "neutral";
          const first = index === 0;
          return (
            <li key={entry.id} className="relative flex gap-3 pb-5 last:pb-0">
              <span className="relative z-10 mt-0.5 flex size-9 shrink-0 items-center justify-center">
                {first && profile ? (
                  <ProfilePicture
                    photo={profile.photo}
                    seed={profile.username}
                    name={profile.name}
                    size={36}
                    className="shadow-[0_0_0_2px_var(--bg)]"
                  />
                ) : (
                  <span className="grid size-9 place-items-center rounded-full bg-bg">
                    <span className={cn("size-2.5 rounded-full", DOT[tone])} />
                  </span>
                )}
              </span>

              <div className="min-w-0 flex-1 pt-1.5">
                <p className="flex flex-wrap items-baseline gap-x-2 text-small leading-snug">
                  <span className="font-semibold text-fg">{entry.title}</span>
                  {entry.at ? <span className="text-caption1 text-muted">{entry.at}</span> : null}
                </p>
                {entry.body ? (
                  <p className="mt-1.5 max-w-[58ch] text-small leading-relaxed text-muted">
                    {entry.body}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
