"use client";

/* ═══════════════════════════════════════════════════════════════════
   The one layout for "here is something that happened to your account"

   A record page used to print its facts as a form — label on the left, value
   on the right, six rows deep. That reads fast and explains nothing, and on a
   page whose whole job is to tell you what happened, the reading is the point.
   So these pages are built the way the account-status screens are: a rule and
   the state at the top, the face beside the headline, then the sentences
   underneath, one section per question, each behind a hairline.

   Nothing here is a card. The dividers do the grouping, which is what lets
   the paragraphs sit at the size they'd be printed in a book rather than
   inside a box with padding.
   ═══════════════════════════════════════════════════════════════════ */

import { Fragment } from "react";
import { cn } from "@/components/ig-ui";
import { useT } from "@/lib/i18n";
import { useDocumentTitle } from "@/lib/use-document-title";

/** The square a record leads with, where the page is about a thing rather
    than about you — a machine, a sign-in, a change. Same footprint as the
    face it replaces, so the headline lands at the same height either way.
    The glyph inside is drawn by the caller at list size and scaled up here,
    which is what keeps one icon map per kind instead of two.
    It is the page's own black with a hairline round it, never a coloured
    slab: a record being the machine you're reading it on is already said by
    the sentence under the headline. Only a bad record tints, and then only
    the glyph. */
export function StatementMark({
  children,
  danger = false,
}: {
  children: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-16 shrink-0 place-items-center rounded-xl border border-border bg-card [&>svg]:size-8",
        danger ? "text-danger-text" : "text-fg",
      )}
    >
      {children}
    </span>
  );
}

/** The headline, the one-line explanation and the date, centred above the
    answers the way a notice is set. */
export function StatementHead({
  title,
  titleTone = "default",
  accent,
  sub,
  meta,
  mark,
  hero,
  className,
}: {
  title: string;
  /** Red only where the state itself is the warning — a deletion in force. */
  titleTone?: "default" | "danger";
  /** One word in the headline, in the danger ink. The stop is named, not the
      whole sentence. */
  accent?: string;
  sub?: React.ReactNode;
  /** The dated line under it — "Suspended on 19 January 2025". */
  meta?: React.ReactNode;
  /** Off where the page already has a picture of its own to put up top. */
  avatar?: boolean;
  /** Something other than the face up top — the ringed tick a screen carries
      when the thing it's announcing happened to the account itself. */
  mark?: React.ReactNode;
  hero?: React.ReactNode;
  className?: string;
}) {
  const t = useT();
  return (
    <header className={cn("flex flex-col items-center text-center", className)}>
      {mark ? <div className="mb-5">{mark}</div> : null}

      <h1
        className={cn(
          "max-w-[22ch] text-title2 leading-[1.15] font-bold tracking-[-0.03em] text-balance sm:text-title1",
          titleTone === "danger" && "text-[color:var(--danger-deep)]",
        )}
      >
        {accent && t(title).includes(accent)
          ? t(title)
              .split(accent)
              .map((part, index) => (
                <Fragment key={index}>
                  {index > 0 ? (
                    <span className="text-[color:var(--danger-deep)]">{accent}</span>
                  ) : null}
                  {part}
                </Fragment>
              ))
          : t(title)}
      </h1>

      {sub ? <p className="mt-2.5 max-w-[44ch] text-subhead leading-[1.55] text-muted">{sub}</p> : null}
      {meta ? (
        <p className="mt-2 max-w-[46ch] text-caption1 leading-relaxed text-muted">{meta}</p>
      ) : null}

      {hero ? <div className="mt-5 w-full">{hero}</div> : null}
    </header>
  );
}

/** One question, answered. The label is the question the reader is actually
    asking at that point — why, what it means, what to do — and the answer is
    ordinary paragraphs under it. */
export function StatementSection({
  label,
  children,
  className,
  index,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
  /** Where this answer sits in a short sequence, printed as a quiet numeral. */
  index?: number;
}) {
  const t = useT();
  return (
    <section className={cn("border-t border-divider py-5", className)}>
      <h2 className="flex items-baseline gap-2.5 text-callout font-semibold text-fg">
        {typeof index === "number" ? (
          <span className="text-footnote font-semibold text-muted tabular-nums">
            {String(index).padStart(2, "0")}
          </span>
        ) : null}
        <span>{t(label)}</span>
      </h2>
      <div className="mt-2 flex flex-col gap-3 text-subhead leading-[1.6] text-muted">
        {children}
      </div>
    </section>
  );
}

/** Things the reader cannot do while the decision stands. This is the one list
    in the app that leads with a crossed circle rather than a tick: a
    suspension is a fence, and naming the fence is kinder than letting someone
    find it. Two items, never a wall of policy. */
export function StatementProhibitions({
  items,
  className,
}: {
  items: string[];
  className?: string;
}) {
  const t = useT();
  return (
    <ul className={cn("flex flex-col gap-3.5", className)}>
      {items.map((item) => (
        <li
          key={item}
          className="flex items-start gap-3 text-subhead leading-[1.55] text-fg/90"
        >
          <svg
            aria-hidden
            viewBox="0 0 16 16"
            className="mt-[5px] size-3 shrink-0 text-danger-text"
            fill="none"
          >
            <path
              d="M3.5 3.5l9 9M12.5 3.5l-9 9"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </svg>
          <span>{t(item)}</span>
        </li>
      ))}
    </ul>
  );
}

/** A paragraph of the statement, kept to a measure you can actually follow to
    the end. Values go inside the sentence rather than beside a label, so the
    one thing a reader came for — what this means for them — is in the first
    clause rather than the right-hand column. */
export function Prose({  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <p className={cn("max-w-[58ch] break-words", className)}>{children}</p>;
}

/** A value inside a sentence, set just far enough apart from the prose to be
    found without being shouted. `bdi` so an address or an email in another
    script can't drag the direction of the whole line with it. */
export function Value({ children }: { children: React.ReactNode }) {
  return <bdi className="font-medium text-fg/90">{children}</bdi>;
}

/** The sections, in one column. Each carries its own top hairline, so the
    space between two answers is the section's padding rather than a gap the
    wrapper invents. */
export function StatementBody({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col">{children}</div>;
}

/** The bottom of the notice: one loud action, the alternatives beneath it,
    and the way out as a plain word last. Every plate is full width, so the bar
    reads as one column. */
export function StatementActions({
  primary,
  secondary,
  quiet,
}: {
  primary?: React.ReactNode;
  secondary?: React.ReactNode[];
  quiet?: React.ReactNode;
}) {
  const rest = (secondary ?? []).filter(Boolean);
  return (
    <div className="flex w-full flex-col items-stretch gap-2">
      {primary}
      {rest.length ? (
        <div className="grid w-full grid-cols-1 gap-2">
          {rest.map((node, index) => (
            <Fragment key={index}>{node}</Fragment>
          ))}
        </div>
      ) : null}
      {quiet ? (
        <div className="flex w-full justify-center pt-1 text-footnote">{quiet}</div>
      ) : null}
    </div>
  );
}

/** The whole screen: the notice, its answers, and the actions at the end.
 *
 * A narrow, centred column rather than a full-bleed document: these pages are
 * read on a phone in one go, and the one action that matters sits at the
 * bottom where the thumb already is.
 *
 * Used by the gate's lock screens and by the public interruption page, which
 * is why it lives here: the second of those is outside the settings layout, so
 * it cannot reach anything that lives inside it. */
export function StatementScreen({
  title,
  titleTone,
  accent,
  lead,
  meta,
  hero,
  mark,
  blocks = [],
  actions,
  foot,
  status,
}: {
  title: string;
  titleTone?: "default" | "danger";
  accent?: string;
  lead: React.ReactNode;
  /** The state as a line above the headline. */
  status?: string;
  /** The dated line under the headline — when this began. */
  meta?: React.ReactNode;
  /** The one number that matters, larger than any text around it. */
  hero?: React.ReactNode;
  /** What sits at the top of the column, when the page has a mark of its own. */
  mark?: React.ReactNode;
  /** Kept for callers that name it; the notice no longer shows a face. */
  avatar?: boolean;
  blocks?: { label: string; body: React.ReactNode }[];
  actions?: React.ReactNode;
  foot?: React.ReactNode;
}) {
  const t = useT();
  useDocumentTitle(t(title));
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <div className="mx-auto w-full max-w-[460px] flex-1 px-5 pt-9 pb-10">
        <StatementHead
          title={title}
          titleTone={titleTone}
          accent={accent}
          sub={lead}
          meta={meta}
          hero={hero}
          mark={mark}
        />

        {blocks.length ? (
          <StatementBody>
            {blocks.map((block) => (
              <StatementSection key={block.label} label={block.label}>
                {block.body}
              </StatementSection>
            ))}
          </StatementBody>
        ) : null}

        {foot ? (
          <Prose className="mt-5 text-caption1 leading-relaxed text-muted">{foot}</Prose>
        ) : null}
      </div>

      {actions ? (
        <div className="px-5 pb-[max(0.9rem,env(safe-area-inset-bottom))] sm:pb-6">
          <div className="mx-auto w-full max-w-[460px]">{actions}</div>
        </div>
      ) : null}
    </div>
  );
}
