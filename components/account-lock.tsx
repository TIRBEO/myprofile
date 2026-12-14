"use client";
import { Check, SfLock, SfWifiSlash } from '@tirbeo/design-tokens';

/* ═══════════════════════════════════════════════════════════════════
   The screen a locked account sees

   When something has shut the account, this replaces the whole settings
   area — no rail, no search, no back chevron, nothing to wander into.
   That's deliberate: a page that explains a stop while letting you carry on
   browsing would just be a banner, and the point of these three states is
   that the account genuinely isn't open.

   Built the way a printed notice is: a rule and the state at the top, your
   face beside the headline, then each question answered behind a hairline —
   why this happened, what it means, what you can do — with the actions
   closing the reading rather than floating over it. An icon of a banned sign
   in the corner made an account stop look like a dialog; the face is the
   thing you came to check on.

   Coming back out of a pause, or calling off a deletion, ends on the fourth
   screen here — the account open again, said on a page of its own instead of
   in a toast at the bottom of the settings.
   ═══════════════════════════════════════════════════════════════════ */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Button, Field, PILL_BASE, PILL_FILL, Sheet, SheetActions, Spinner, Textarea, cn } from "@/components/ig-ui";
import { ProfilePicture } from "@/components/profile-picture";
import { ThemeToggle } from "@/components/theme-toggle";
import { Prose, StatementActions, StatementProhibitions, StatementScreen } from "@/components/statement";
import { SupportPill } from "@/lib/support";
import {
  clearWelcome,
  skipRestriction,
  useAccountLock,
  useWelcome,
  writeWelcome,
  type Lock,
  type Welcome,
} from "@/lib/account-state";
import { type Appeal, appeal, appealFor, decisionStatus } from "@/lib/account-status";
import { GRACE_DAYS, remaining } from "@/lib/delete-account";
import {
  apiCancelDeletion,
  apiReactivate,
  getAccountState,
  loadAccountState,
} from "@/lib/account-lifecycle";
import { endSessionAndLeave, redirectToLogin } from "@/lib/session";
import { ago, formatDate, formatStamp } from "@/lib/dates";
import { haptic } from "@/lib/haptics";
import { useProfile } from "@/lib/profile";
import { useDocumentTitle } from "@/lib/use-document-title";
import { useToast } from "@/lib/use-toast";
import { trackError, trackEvent, withRef } from "@/lib/telemetry";

/** One sentence in is enough to read, but not enough to review. */
export const MIN_CHARS = 40;
const MAX_CHARS = 900;

export { SignOutPill };
export { ReviewSheet };
export function AccountLockScreen() {
  const { lock, loading, failed, signedOut } = useAccountLock();
  const welcome = useWelcome();

  /* A held account is one screen, not a document to scroll through. The
     header adds 64px to a viewport-sized statement, which is enough to raise
     a scrollbar for nothing — hide it, but keep scrolling available for the
     rare short screen. */
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("scrollbar-none");
    return () => root.classList.remove("scrollbar-none");
  }, []);

  return (
    <div className="bg-bg">
      {/* The lock screens replace the whole shell, rail and header included.
          This bar takes the header's place: the brand on the left, and on the
          right the two things that are still the reader's — whose account this
          is, and the theme they read it in. Same 56px sticky bar as accounts. */}
      <LockHeader />
      {/* The first read hasn't answered, so this screen doesn't yet know which
          of itself it is. It is shown by the gate for any path, which is the
          one moment where the account's state is genuinely unknown — and a
          dashboard is the wrong thing to render into an unknown. */}
      {!lock && !welcome && loading ? <Checking /> : null}
      {/* The cookie was refused. Not an outage: this browser simply is not
          holding a session any more, and the way on is back through sign-in. */}
      {!lock && !welcome && signedOut ? <SignedOut /> : null}
      {/* The read did not answer and there is nothing cached to fall back on.
          Showing the dashboard here would be the gate failing open, so the
          account is held at a door that says it could not ask. */}
      {!lock && !welcome && !signedOut && failed ? <CouldNotRead /> : null}
      {lock?.kind === "deactivated" ? <Deactivated lock={lock} /> : null}
      {lock?.kind === "deletion" ? <Deletion lock={lock} /> : null}
      {lock?.kind === "restriction" ? <Restricted lock={lock} /> : null}
      {lock && (lock.kind === "banned" || lock.kind === "suspended" || lock.kind === "deleted") ? (
        <Blocked lock={lock} />
      ) : null}
      {/* A lock that has just been lifted is the only thing on this screen
          while the account is otherwise open. */}
      {!lock && !failed && !signedOut && welcome ? <BackAgain welcome={welcome} /> : null}
    </div>
  );
}

/** A quiet action that belongs to the page rather than the bottom bar. */
function RowButton({
  children,
  onClick,
}: {
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-between gap-4 border-b border-divider py-3 text-left text-callout font-medium text-fg transition-colors last:border-b-0 hover:text-link active:opacity-70"
    >
      <span className="truncate">{children}</span>
      <span aria-hidden className="shrink-0 text-muted">
        →
      </span>
    </button>
  );
}

function LockHeader() {
  const profile = useProfile();
  return (
    <header className="sticky top-0 z-50 border-b border-divider bg-bg">
      {/* Accounts' header geometry, exactly: 64px, a 72rem measure centred,
          brand at the left edge and every control at the right one. The lock
          screen is a page of the same product, not a modal in front of it. */}
      <div className="mx-auto flex h-16 w-full max-w-[72rem] items-center justify-between gap-3 px-5 sm:px-6">
        <span className="text-body leading-none font-semibold tracking-[-0.02em]">Tirbeo</span>
        <div className="flex min-w-0 items-center gap-3">
          {profile?.username ? (
            <span className="flex min-w-0 items-center gap-2">
              <ProfilePicture
                photo={profile.photo}
                seed={profile.username}
                name={profile.name}
                size={24}
              />
              <span className="max-w-[170px] truncate text-footnote text-muted">
                @{profile.username}
              </span>
            </span>
          ) : null}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

/** The first read hasn't answered yet. It's a moment, not a page — a ring and
    one line saying what it is waiting for. The line matters: a bare spinner on
    an empty screen reads as a page that broke, and the reader has nothing to
    decide about. It is also bounded now — the read gives up at six seconds and
    becomes `CouldNotRead` below, which has actions. */
function Checking() {
  useDocumentTitle("Loading your account");
  /* The read has its own six-second deadline, so this fallback should never
     be the screen anyone sees. It exists for the one case the deadline cannot
     cover — a document whose boot read never settled and whose module state
     still says "unknown" — so the page stops being a spinner that turns
     forever and becomes a thing that can be answered: ask again, or leave. */
  const [slow, setSlow] = useState(false);
  const [retrying, setRetrying] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setSlow(true), 7_000);
    return () => window.clearTimeout(id);
  }, []);

  if (slow) {
    return (
      <div className="grid min-h-dvh place-items-center px-6 py-10 text-center">
        <div className="flex w-full max-w-[380px] flex-col items-center gap-4">
          <p className="text-subhead leading-relaxed text-muted">
            The account hasn’t answered yet. Nothing has changed — it is just
            taking longer than this screen will wait.
          </p>
          <div className="flex w-full flex-col gap-2">
            <Button
              variant="primary"
              loading={retrying}
              onClick={() => {
                setRetrying(true);
                void loadAccountState().finally(() => setRetrying(false));
              }}
            >
              Try again
            </Button>
            <Button variant="secondary" onClick={endSessionAndLeave}>
              Sign out of this device
            </Button>
          </div>
        </div>
      </div>
    );
  }

  /* A skeleton shaped like the notice that is coming: centred headline,
     centred lead, then the same hairlines the answers will sit behind. The
     layout doesn't jump when the words arrive, and a slow read doesn't look
     like a page that broke. */
  return (
    <div
      className="mx-auto w-full max-w-[460px] px-5 pt-9 pb-10"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">Loading…</span>
      <div className="flex flex-col items-center">
        <Shimmer className="h-[26px] w-[82%] rounded-md" />
        <Shimmer className="mt-2 h-[26px] w-[54%] rounded-md" />
        <Shimmer className="mt-4 h-[13px] w-[70%] rounded-sm" />
        <Shimmer className="mt-2 h-[13px] w-[52%] rounded-sm" />
      </div>
      <div className="mt-8 flex flex-col">
        {[0, 1, 2].map((section) => (
          <div key={section} className="border-t border-divider py-5">
            <Shimmer className="h-[14px] w-[104px] rounded-sm" />
            <Shimmer className="mt-3 h-[12px] w-full rounded-sm" />
            <Shimmer className="mt-2 h-[12px] w-[92%] rounded-sm" />
            <Shimmer className="mt-2 h-[12px] w-[64%] rounded-sm" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** One grey block of the skeleton, breathing so it reads as "working" rather
    than as content that failed to load. */
function Shimmer({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse bg-surface-2", className)} />;
}

/** The account refused this browser's cookie. The settings gate holds the door
    for a reason — nothing here can say what the account looks like — but the
    reason is a signed-out reader, not an outage, so the screen names that and
    offers sign-in. "Try again" would be the wrong promise: a refused cookie is
    refused however many times it is offered. */
function SignedOut() {
  return (
    <StatementScreen
      title="You're signed out"
      status="Signed out"
      lead="This browser no longer holds a session on your account, so there is nothing here for it to read."
      blocks={[
        {
          label: "What happened",
          body: (
            <>
              <Prose>This browser no longer holds a session on your account, so there is nothing here for it to read. That can happen after a sign-out, a cleared cookie store, or a session that expired.</Prose>
              <Prose>It affects this browser only. It does not mean the account was closed or deleted, and other devices you are signed in on are not affected.</Prose>
            </>
          ),
        },
        {
          label: "What this means",
          body: (
            <>
              <Prose>Signing in again restores access and brings you back to this page. Nothing was changed on the account while this browser was signed out.</Prose>
              <Prose>If you don't recognize the sign-out, sign in and review the devices under Settings → Devices, then change your password if anything looks unfamiliar.</Prose>
            </>
          ),
        },
      ]}
      actions={
        <StatementActions
          primary={<Full label="Sign in again" onClick={redirectToLogin} />}
          secondary={[
            /* Both of these screens exist because the account cannot be talked
               to, so filing a request through it would be a form that can only
               answer the way the screen already has. */
            <SupportPill mailOnly subject="Signed out of the settings" lines={["Account state: not asked — this browser holds no session"]} />,
          ]}
        />
      }
    />
  );
}

/** The account-state read failed.
 *
 * A recovery screen, not a document: one centred column with the reason, the
 * one action that can fix it, and the two ways out. It sits in the middle of
 * the viewport instead of stretching a notice over a full page — there is no
 * long reading here, and a footer bar pinned to the bottom of an empty page
 * reads as a broken layout.
 *
 * It also never claims more than it knows: nothing was changed, and the app
 * cannot say which state the account is in until a read answers. */
function CouldNotRead() {
  useDocumentTitle("We can't load your account");
  const [busy, setBusy] = useState(false);
  const [stillFailing, setStillFailing] = useState(false);

  async function retry() {
    setBusy(true);
    setStillFailing(false);
    await loadAccountState();
    setBusy(false);
    /* The gate repaints from the store; if it is still holding this screen a
       moment later, the read did not answer, so say so under the button
       instead of leaving the press with no visible result. */
    window.setTimeout(() => setStillFailing(true), 600);
  }

  return (
    /* The lock header (64px) is already above this, and it is sticky rather
       than part of this block — so this fills the rest of the screen instead
       of adding a second full viewport under it. */
    <div className="flex min-h-[calc(100dvh-4rem)] flex-col bg-bg">
      <main className="flex flex-1 items-center justify-center px-5 pt-8 pb-12 sm:py-10">
        <div className="w-full max-w-[420px] text-center">
          {/* The mark is a quiet ring, not a red alarm: a dropped read is a
              moment, and an error page that shouts makes it feel permanent. */}
          <span
            aria-hidden
            className="mx-auto grid size-14 place-items-center rounded-2xl border border-border bg-card text-muted shadow-[0_1px_0_var(--border)] sm:size-16"
          >
            <SfWifiSlash className="size-6 sm:size-7" />
          </span>

          <h1 className="mt-5 text-title2 leading-[1.15] font-bold tracking-[-0.03em] text-balance">
            We can’t load your account
          </h1>
          <p className="mx-auto mt-2 max-w-[38ch] text-subhead leading-[1.55] text-muted">
            The connection or the service did not answer. Nothing was changed on
            your account, and no action was taken.
          </p>

          {/* One short reassurance line, not a wall of explanation: the page's
              job is the button, and on a small phone everything above it has
              to fit without a scroll. */}
          <div className="mt-4 flex items-start gap-3 rounded-2xl border border-border bg-card px-3.5 py-3 text-left">
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-surface-2 text-text-2">
              <SfLock className="size-4" />
            </span>
            <p className="min-w-0 text-footnote leading-relaxed text-muted">
              <span className="font-semibold text-fg">Your account is not locked.</span>{" "}
              Settings stay hidden only until a read answers. A second try
              usually works.
            </p>
          </div>

          {stillFailing && !busy ? (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-border bg-surface-2 px-3.5 py-2.5 text-left text-footnote leading-relaxed text-muted"
            >
              Still no answer. You can try once more, sign out, or email support —
              nothing on the account changed.
            </p>
          ) : null}

          <div className="mt-5 flex w-full flex-col items-stretch gap-2">
            <Full label={busy ? "Trying again…" : "Try again"} busy={busy} onClick={retry} />
            <SupportPill
              mailOnly
              subject="Account state could not be read"
              lines={["Account state: unknown — the account-state read failed"]}
            />
            <SignOutPill />
          </div>
        </div>
      </main>
    </div>
  );
}

/* ── The one screen they are all built from ─────────────────────── */

/** Every action on this screen is a write to the account followed by a re-read
 *  of it. One runner holds all three halves of that — the busy flag that stops
 *  a second press, the catch that says why it failed, and the success buzz —
 *  because each screen used to hold its own `try/finally` and several of them
 *  forgot the `catch`, which left a failed reactivation with no message at all
 *  and a button that looked idle. */
function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function run<T>(doWrite: () => Promise<T>, said: string): Promise<T | null> {
    if (busy) return null;
    setBusy(true);
    try {
      const value = await doWrite();
      haptic("success");
      toast.success(said);
      return value;
    } catch (err) {
      trackError("account-lock.action", err);
      haptic("error");
      toast.error(withRef(err instanceof Error && err.message ? err.message : "That didn't go through. Try again.", err));
      return null;
    } finally {
      setBusy(false);
    }
  }

  return { busy, run };
}

function Full({
  label,
  onClick,
  busy = false,
  tone = "primary",
}: {
  label: string;
  onClick: () => void;
  /** The label already says "Doing…"; this stops the second press behind it. */
  busy?: boolean;
  tone?: keyof typeof PILL_FILL;
}) {
  return (
    <button
      type="button"
      disabled={busy}
      aria-busy={busy || undefined}
      onClick={() => {
        if (busy) return;
        haptic(tone === "outline" ? "light" : "medium");
        onClick();
      }}
      className={cn(PILL_BASE, PILL_FILL[tone], busy && "opacity-60")}
    >
      {busy ? <Spinner size={17} /> : null}
      <span className="min-w-0">{label}</span>
    </button>
  );
}

/** The second choice is a plain word, not a second button — one thing on the
    screen is allowed to be loud. */
function Plain({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button
      variant="ghost"
      onClick={() => {
        haptic("light");
        onClick();
      }}
    >
      {label}
    </Button>
  );
}

/** The locked screen is the only page the account opens, so it has to hold the
    way out of it: the rail's sign-out is unreachable behind the gate, and
    without this a closed account is stranded on its own closure screen. */
function SignOutPill() {
  return <Plain label="Sign out of this device" onClick={endSessionAndLeave} />;
}

/** The face a reopened account puts up, with the tick on the corner. The
    ring is a hairline and the tick the one accent: an account coming back is
    a quiet correction, not a celebration. */
function BackMark() {
  const profile = useProfile();
  if (!profile) return null;
  return (
    <span className="relative grid shrink-0 place-items-center rounded-full border border-border p-1">
      <ProfilePicture photo={profile.photo} seed={profile.username} name={profile.name} size={64} />
      <span
        aria-hidden
        className="absolute -right-0.5 -bottom-0.5 grid size-[26px] place-items-center rounded-full bg-accent text-accent-fg shadow-[0_0_0_3px_var(--bg)]"
      >
        <Check className="size-[13px]" strokeWidth={3} />
      </span>
    </span>
  );
}

/* ── 1. A pause you took ────────────────────────────────────────── */

function Deactivated({ lock }: { lock: Lock }) {
  /** The reason and the date come from the account, not this browser — so the
      screen says the same thing whoever opened it. */
  const account = getAccountState();
  const record = account?.deactivated
    ? { at: account.deactivatedAt ? Date.parse(account.deactivatedAt) : Date.now(), reason: account.deactivatedReason ?? "" }
    : null;
  const { busy, run } = useAction();

  async function comeBack() {
    /* The write re-reads the account, which repaints this screen from a
       snapshot that no longer says "deactivated". Whatever the hand-off screen
       needs is taken before the write, not after. */
    const from = record?.at ?? Date.now();
    if (!await run(() => apiReactivate(), "Your account is open again")) return;
    trackEvent("settings.account_reactivated", { detail: "lock_screen" });
    writeWelcome({ kind: "reactivated", at: Date.now(), from });
  }

  return (
    <StatementScreen
      title={lock.title}
      status="Account paused"
      lead={lock.sub}
      meta={record ? `Paused on ${formatStamp(record.at)}` : null}
      blocks={[
        {
          label: "Why this happened",
          body: (
            <>
              <Prose className="text-subhead leading-relaxed">
                You paused this account yourself{record ? ` on ${formatStamp(record.at)}` : ""}{record?.reason ? `, with the reason “${record.reason}”.` : "."}
              </Prose>
              <Prose className="text-subhead leading-relaxed">
                A pause is a break you can take without giving anything up. The account stays yours: it is hidden from other people rather than removed, and nothing is deleted while the pause stands.
              </Prose>
              <Prose className="text-subhead leading-relaxed">
                While paused, your profile is not shown, people who visit it are told it is unavailable, and posts, replies and messages from this account stop reaching anyone new. Your username stays held for you, so no one else can take it.
              </Prose>
              <Prose className="text-subhead leading-relaxed">
                Every other device was signed out when the pause started. When you bring the account back you will sign in again with your password, and sessions you had forgotten about stay signed out until you sign in on them again.
              </Prose>
              <Prose className="text-subhead leading-relaxed">
                There is no deadline on a pause. It lasts until you reactivate, and you can reactivate at any time — today, next month, or a year from now.
              </Prose>
              <Prose className="text-small leading-relaxed">
                Read about <a href="https://docs.tirbeo.com/guidelines/account-pause" target="_blank" rel="noreferrer" className="text-link underline">pausing your account</a>, how <a href="https://docs.tirbeo.com/guidelines/account-reactivation" target="_blank" rel="noreferrer" className="text-link underline">reactivation works</a>, or <a href="https://docs.tirbeo.com/guidelines/support" target="_blank" rel="noreferrer" className="text-link underline">contact support</a> if something doesn't look right.
              </Prose>
            </>
          ),
        },
        {
          label: "What stays the same",
          body: (
            <>
              <Prose className="text-subhead leading-relaxed">Nothing was deleted. Your posts, photos, replies, messages, followers, saved items and settings are all still on the account, exactly where you left them.</Prose>
              <Prose className="text-subhead leading-relaxed">People who already had something from you in a feed or a chat keep what they already received; the pause stops new things from reaching them.</Prose>
              <Prose className="text-subhead leading-relaxed">The account is not searchable and the profile is not public while the pause stands.</Prose>
            </>
          ),
        },
        {
          label: "What this means",
          body: (
            <>
              <Prose className="text-subhead leading-relaxed">Only the pause is new. Reactivating puts the profile back and lets the account post and message again; it does not undo the sign-out on other devices.</Prose>
              <Prose className="text-subhead leading-relaxed">If you would rather leave for good, deleting the account is a separate step. Pausing first does not start, shorten or cancel a deletion window.</Prose>
            </>
          ),
        },
      ]}
      actions={
        <StatementActions
          primary={<Full label={busy ? "Reactivating…" : "Reactivate now"} busy={busy} onClick={comeBack} />}
          secondary={[
            <SupportPill
              refCode={getAccountState()?.refCode}
              subject="Paused account"
              lines={[
                "Account state: paused (self-deactivated)",
                record ? `Paused on: ${formatStamp(record.at)}` : null,
              ]}
            />,
          ]}
          quiet={<SignOutPill />}
        />
      }
    />
  );
}

/* ── 2. A deletion already asked for ───────────────────────────── */

function Deletion({ lock }: { lock: Lock }) {
  const account = getAccountState();
  const finalAtMs = account?.deletionFinalAt ? Date.parse(account.deletionFinalAt) : null;
  /* The window is a fixed 30 days from the request, so the request moment is
     the final date minus that. */
  const asked = finalAtMs != null ? finalAtMs - GRACE_DAYS * 86_400_000 : Date.now();
  const { busy, run } = useAction();
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [policyOpen, setPolicyOpen] = useState(false);

  /* Downloading needs the account open, so the sheet's real offer is to stop
     the deletion and take the reader straight to the copy — one decision, not
     a round trip through settings. */
  async function cancelAndDownload() {
    setDownloadOpen(false);
    if (!await run(() => apiCancelDeletion(), "The deletion is called off")) return;
    trackEvent("settings.account_deletion_cancelled", { detail: "download_sheet" });
    window.location.assign("/settings/download-data");
  }

  async function keepIt() {
    if (!await run(() => apiCancelDeletion(), "The deletion is called off")) return;
    trackEvent("settings.account_deletion_cancelled", { detail: "lock_screen" });
    writeWelcome({ kind: "deletion-cancelled", at: Date.now(), from: asked });
  }

  const left = finalAtMs != null ? remaining(finalAtMs) : null;
  const leftLabel = !left || left.done
    ? "the window has run out"
    : left.days >= 1
      ? `${left.days} day${left.days === 1 ? "" : "s"} left`
      : `${left.hours} hour${left.hours === 1 ? "" : "s"} left`;

  const refCode = account?.refCode ?? null;
  const supportLines = [
    "Account state: scheduled for deletion",
    `Asked for on: ${formatStamp(asked)}`,
    finalAtMs != null ? `Final on: ${formatDate(finalAtMs)}` : "Final date: missing from the account record",
  ];

  if (finalAtMs == null) {
    return (
      <StatementScreen
        title={lock.title}
        status="Scheduled deletion"
        lead="Nothing has been deleted yet, but the account hasn’t given the date the deletion would run."
        blocks={[
          {
            label: "Why this happened",
            body: (
              <>
                <Prose>You asked to close this account. Nothing has run yet.</Prose>
                <Prose>The account's record is missing the date the deletion would run, so this screen cannot show a countdown or promise when anything would happen.</Prose>
              </>
            ),
          },
          {
            label: "What this means",
            body: (
              <>
                <Prose>A missing date does not mean the account has been deleted. It means the request exists but the deadline could not be read here.</Prose>
                <Prose>Nothing was removed while this screen was shown. The account and its content are still there.</Prose>
              </>
            ),
          },
          {
            label: "What you can do",
            body: (
              <>
                <Prose>“Keep my account” below calls the deletion off. If that does not go through, write to support with your reference code and a person can find the request and stop it.</Prose>
                <Prose>Do not open another account to work around this — that is a separate problem, not a fix for this request.</Prose>
              </>
            ),
          },
        ]}
        actions={
          <StatementActions
            primary={<Full label={busy ? "Cancelling…" : "Keep my account"} busy={busy} onClick={keepIt} />}
            secondary={[<SupportPill key="support" refCode={refCode} subject="Scheduled deletion — no final date" lines={supportLines} />]}
            quiet={<SignOutPill />}
          />
        }
      />
    );
  }


  return (
    <>
      <StatementScreen
        title={lock.title}
        status="Scheduled deletion"
        lead="Nothing has been deleted yet. You can stop it below."
        meta={`Asked for on ${formatStamp(asked)} · Final on ${formatDate(finalAtMs)} · ${leftLabel}`}
        blocks={[
          {
            label: "Why this happened",
            body: (
              <>
                <Prose>
                  You asked to close this account on {formatStamp(asked)}. That request opened a{" "}
                  {GRACE_DAYS}-day window that runs out on {formatDate(finalAtMs)} — until then,
                  nothing has been deleted.
                </Prose>
                <Prose>
                  While the clock runs, the account is closed to normal use: no posting, replying,
                  messaging or changing settings. The record itself is still whole, and the deletion
                  can still be called off.
                </Prose>
                <Prose>
                  Every other device was signed out when the request was made. Signing in somewhere
                  else does not cancel the deletion — only the button below does.
                </Prose>
              </>
            ),
          },
          {
            label: "What happens at the deadline",
            body: (
              <>
                <Prose>
                  If you do nothing, everything — your profile, posts, photos, replies, messages,
                  followers, saved items and settings — is removed on {formatDate(finalAtMs)}.
                </Prose>
                <Prose>
                  Deletion is permanent once it runs. The account and its content cannot be
                  recovered, and your username may become available to someone else.
                </Prose>
                <Prose>
                  Some records can outlive the account where the law, fraud prevention or a safety
                  review requires it, and backup copies expire on their own schedule.
                </Prose>
              </>
            ),
          },
          {
            label: "What this means",
            body: (
              <Prose>
                Nothing has been deleted yet. The account is still whole; only the request and the
                window are new. Calling it off stops the clock entirely, and asking again later
                starts a fresh {GRACE_DAYS}-day window.
              </Prose>
            ),
          },
          {
            label: "Your data, and the fine print",
            body: (
              <>
                <Prose>
                  If you want a copy of your information, it can be prepared before the deadline —
                  but the download page needs an open account, so it opens once the deletion is
                  called off.
                </Prose>
                <RowButton onClick={() => setPolicyOpen(true)}>Read the full policy</RowButton>
              </>
            ),
          },
        ]}
        actions={
          <StatementActions
            primary={<Full label={busy ? "Cancelling…" : "Keep my account"} busy={busy} onClick={keepIt} />}
            secondary={[
              <Full
                key="download"
                tone="outline"
                label="Download your data"
                onClick={() => setDownloadOpen(true)}
              />,
              <SupportPill
                key="support"
                refCode={refCode}
                subject="Scheduled deletion"
                lines={supportLines}
              />,
            ]}
            quiet={<SignOutPill />}
          />
        }
        foot={`Cancel any time before the deadline. The clock stops the moment you do. The window is ${GRACE_DAYS} days from the request.`}
      />

      {downloadOpen ? (
        <Sheet
          title="Download your data"
          onClose={() => setDownloadOpen(false)}
          footer={
            <SheetActions
              cancelLabel="Close"
              onCancel={() => setDownloadOpen(false)}
              confirmLabel={busy ? "Cancelling…" : "Cancel deletion & download"}
              loading={busy}
              onConfirm={() => { if (!busy) void cancelAndDownload(); }}
            />
          }
        >
          <div className="flex flex-col gap-4">
            {/* What the reader gets, said once, in the same card language as
                the page behind it. */}
            <div className="flex items-start gap-3 rounded-2xl border border-border bg-surface-2 p-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-border bg-card text-caption2 font-semibold text-text-2">
                ZIP
              </span>
              <div className="min-w-0">
                <p className="text-callout font-semibold">A copy of everything on your account</p>
                <p className="mt-1 text-footnote leading-relaxed text-muted">
                  Prepared by Settings → Download your data, which stays closed while a deletion
                  is scheduled.
                </p>
              </div>
            </div>

            <ul className="flex flex-col gap-3">
              {[
                "Calling the deletion off changes nothing else — your posts, photos and messages stay exactly as they are.",
                "The download page opens straight away, and a fresh request can still be started later.",
                "Can’t sign in? Support can prepare a copy for you.",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5 text-subhead leading-[1.5] text-fg/85">
                  <span aria-hidden className="mt-[7px] size-1.5 shrink-0 rounded-full bg-accent" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <p className="text-footnote leading-relaxed text-muted">
              For a copy without opening the account, write to{" "}
              <a
                href="mailto:support@tirbeo.com?subject=Copy%20of%20my%20data"
                className="font-medium text-link underline underline-offset-2"
              >
                support@tirbeo.com
              </a>
              .
            </p>
          </div>
        </Sheet>
      ) : null}

      {policyOpen ? (
        <Sheet
          title="About deleting an account"
          description={`What the ${GRACE_DAYS}-day window is, what is kept, and what can be undone.`}
          onClose={() => setPolicyOpen(false)}
          footer={
            <button
              type="button"
              onClick={() => setPolicyOpen(false)}
              className={cn(PILL_BASE, PILL_FILL.primary)}
            >
              Got it
            </button>
          }
        >
          <div className="overflow-hidden rounded-2xl border border-border bg-surface-2">
            {[
              {
                title: "The window",
                body: `Asking to close an account starts a ${GRACE_DAYS}-day pause before anything runs. During it the account is closed to normal use but nothing is deleted, and calling the request off restores everything as it was.`,
              },
              {
                title: "At the deadline",
                body: "The account, its content and its settings are removed permanently and cannot be recovered. The username may become available to someone else.",
              },
              {
                title: "What can outlive it",
                body: "Records the law, fraud prevention or a safety review requires, plus backup copies that expire on their own schedule.",
              },
              {
                title: "Changing your mind later",
                body: `A cancelled request is not reused — asking to close the account again starts a fresh ${GRACE_DAYS}-day window.`,
              },
            ].map((row, index) => (
              <div
                key={row.title}
                className={cn("px-4 py-3.5", index > 0 && "border-t border-divider")}
              >
                <p className="text-callout font-semibold tracking-[-0.01em]">{row.title}</p>
                <p className="mt-1 text-footnote leading-relaxed text-muted">{row.body}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-footnote leading-relaxed text-muted">
            The full policy lives at{" "}
            <a
              href="https://docs.tirbeo.com/guidelines/account-deletion"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-link underline underline-offset-2"
            >
              docs.tirbeo.com/guidelines/account-deletion
            </a>
            .
          </p>
        </Sheet>
      ) : null}
    </>
  );

}

/* ── 3. A decision that has to be read ─────────────────────────── */

function Restricted({ lock }: { lock: Lock }) {
  const router = useRouter();
  const toast = useToast();
  const decision = lock.decision;
  const [appealRow, setAppealRow] = useState<Appeal | null>(() =>
    decision ? appealFor(decision.item.id) : null,
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const { busy, run } = useAction();

  if (!decision) return null;
  const { section, item } = decision;
  const status = decisionStatus(item, appealRow);

  function carryOn() {
    skipRestriction(item.id);
    trackEvent("settings.restriction_acknowledged", { metadata: { decision: item.id } });
    haptic("light");
    toast.success("Marked as read — carry on");
    router.replace("/settings");
  }

  async function send(note: string) {
    /* The event reference rides along inside the note, so the reviewer (and
       the admin ref lookup) can pull the exact record behind the decision. */
    const ref = getAccountState()?.refCode;
    const fullNote = `${ref ? `[ref ${ref} · decision ${item.id}] ` : `[decision ${item.id}] `}${note}`.slice(0, MAX_CHARS);
    const filed = await run(
      () => appeal(item.id, fullNote),
      "Review requested — we'll answer under Account status",
    );
    if (!filed) return;
    /* An appeal is an answer, so it clears the stop the same way reading the
       decision does. Both leave the decision itself on file — now on the
       account, where a review server can answer it. */
    skipRestriction(item.id);
    setAppealRow(filed);
    setSheetOpen(false);
    trackEvent("settings.appeal_filed", { metadata: { decision: item.id, appeal: filed.id } });
    router.replace("/settings");
  }

  return (
    <>
      <StatementScreen
        title={item.title}
        status="Access restricted"
        lead={item.sub}
        meta={`Decided on ${formatDate(item.at)} · ${ago(item.at)}`}
        blocks={[
          {
            label: "Why this happened",
            body: (
              <>
                <Prose className="text-subhead leading-relaxed">
                  A decision under {section.title.toLowerCase()} was recorded on {formatDate(item.at)}.
                </Prose>
                <Prose className="text-subhead leading-relaxed">
                  Rule applied: {item.guideline}.
                </Prose>
                <Prose className="text-subhead leading-relaxed">
                  A decision is a finding about something the account did, not a deletion. The account and its content are still here.
                </Prose>
                <Prose className="text-subhead leading-relaxed">
                  The account is held where this decision reaches until it is reviewed or set aside. What it covers can be one feature, one post, or the whole account — the decision text above says which.
                </Prose>
                <Prose className="text-subhead leading-relaxed">
                  Reading the decision does not change it. You can appeal it, set it aside, or leave the account alone and come back to it later.
                </Prose>
                <Prose className="text-small leading-relaxed">
                  Read about <a href="https://docs.tirbeo.com/guidelines/account-integrity" target="_blank" rel="noreferrer" className="text-link underline">account integrity</a>, how <a href="https://docs.tirbeo.com/guidelines/appeals" target="_blank" rel="noreferrer" className="text-link underline">appeals</a> work, or <a href="https://docs.tirbeo.com/guidelines/support" target="_blank" rel="noreferrer" className="text-link underline">contact support</a> if you think this is a mistake.
                </Prose>
              </>
            ),
          },
          {
            label: "What this means",
            body: appealRow ? (
              <>
                <Prose className="text-subhead leading-relaxed">Your appeal was filed {ago(appealRow.at)} and is waiting on review. {status.word}. The account stays where this decision reaches until the review answers.</Prose>
                <Prose className="text-subhead leading-relaxed">An appeal asks a person to look at the decision again. It can be changed, confirmed, or answered with a different outcome, and the result appears under Account status.</Prose>
              </>
            ) : (
              <>
                <Prose className="text-subhead leading-relaxed">The decision limits the account where it applies. Nothing has been deleted, and the rest of the account is unaffected apart from what the decision names.</Prose>
                <Prose className="text-subhead leading-relaxed">You can appeal it, or set it aside so it stops blocking the account. Either way the decision stays listed under Account status as part of the record.</Prose>
              </>
            ),
          },
          {
            label: "What you can do",
            body: (
              <>
                <Prose className="text-subhead leading-relaxed">{item.ask} You can also read the full decision and the guidelines that apply before you decide.</Prose>
                <Prose className="text-subhead leading-relaxed">If you appeal, include the details a reviewer needs: what happened, what you think was misread, and any dates, links or context that help. Only what you write and the decision itself go to the reviewer.</Prose>
                <Prose className="text-subhead leading-relaxed">Setting the decision aside lets you carry on; it does not remove the decision from your record. If you would rather leave the account, that is a separate step under Settings.</Prose>
              </>
            ),
          },
        ]}
        actions={
          <StatementActions
            primary={
              appealRow ? (
                <Full label="I've read this — carry on" onClick={carryOn} />
              ) : (
                <Full label="Appeal this decision" onClick={() => setSheetOpen(true)} />
              )
            }
            secondary={[
              /* Setting the decision aside is the choice most readers of a
                 notice actually want, so it is a button beside support rather
                 than a word under it — once it has been taken, the loud row
                 above is the same thing, and saying it twice would be noise. */
              appealRow ? null : (
                <Full tone="outline" label="I've read this — carry on" onClick={carryOn} />
              ),
              <button
                type="button"
                onClick={() => setInfoOpen(true)}
                className="text-footnote font-medium text-link underline"
              >
                Learn more
              </button>,
              <SupportPill
                refCode={getAccountState()?.refCode}
                subject="Account decision"
                lines={[
                  `Decision: ${item.title}`,
                  item.guideline ? `Rule applied: ${item.guideline}` : null,
                  item.at ? `Decided on: ${formatStamp(item.at)}` : null,
                ]}
              />,
            ]}
            quiet={<SignOutPill />}
          />
        }
        foot="Setting the decision aside stops it blocking the account; it stays listed under Account status."
      />

      {sheetOpen ? (
        <ReviewSheet ask={item.ask} busy={busy} onClose={() => setSheetOpen(false)} onFiled={send} />
      ) : null}

      {infoOpen ? (
        <Sheet title="About this decision" onClose={() => setInfoOpen(false)}>
          <div className="space-y-3 text-small leading-relaxed text-fg">
            <p>{item.title}</p>
            <p className="text-text-3">{item.guideline}</p>
            <p>
              Guidelines:{" "}
              <a href="https://docs.tirbeo.com/guidelines/account-integrity" target="_blank" rel="noreferrer" className="text-link underline">
                docs.tirbeo.com/guidelines/account-integrity
              </a>
            </p>
          </div>
        </Sheet>
      ) : null}
    </>
  );
}

/* ── 3b. A closure only the account can explain ────────────────────
   A ban, a suspension and a deletion read the same way on purpose: the
   reason, what it means for the data, and the one way out. What differs is
   the way out — a ban and a suspension can be appealed (both are decisions
   with a live restriction behind them), a deletion cannot, so it only offers
   support. Unlike a restriction, none of these can be set aside: they are
   closure, not a notice. */

function Blocked({ lock }: { lock: Lock }) {
  const account = getAccountState();
  const [appealRow, setAppealRow] = useState<Appeal | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const { busy, run } = useAction();

  const banned = lock.kind === "banned";
  const suspended = lock.kind === "suspended";
  const deleted = lock.kind === "deleted";
  const appealable = banned || suspended;
  /* The account says whether the live decision has already been appealed, so a
     reload cannot hand back a button for a second filing of the same decision —
     and a closure that was closed before this device ever opened it is shown as
     what it is: waiting on a review. */
  const filed = appealRow !== null || (account?.appealFiled ?? false);

  const refCode = account?.refCode ?? null;
  const reason = account?.reason ?? null;
  const untilMs = account?.until ? Date.parse(account.until) : null;
  const meta = untilMs
    ? suspended
      ? `Suspended until ${formatDate(untilMs)}`
      : `Ends ${formatDate(untilMs)}`
    : null;

  async function send(note: string) {
    /* The event reference rides inside the note so the reviewer (and the admin
       ref lookup) can pull the exact decision behind the closure. The decision
       row is named too — the API only falls back to "the latest live
       restriction" when a session can't say which decision it means. */
    const ref = getAccountState()?.refCode;
    const fullNote = `${ref ? `[ref ${ref}] ` : ""}${note}`.slice(0, MAX_CHARS);
    const row = await run(
      () => appeal(getAccountState()?.decisionId ?? "", fullNote),
      "Review requested — we'll answer under Account status",
    );
    if (!row) return;
    setAppealRow(row);
    setSheetOpen(false);
    trackEvent("settings.appeal_filed", { metadata: { scope: lock.kind, appeal: row.id } });
  }

  const supportLines = [
    `Account state: ${deleted ? "deleted" : banned ? "banned" : "suspended"}`,
    reason ? `Reason: ${reason}` : null,
    untilMs ? `Ends on: ${formatDate(untilMs)}` : null,
  ];

  return (
    <>
      <StatementScreen
        title={lock.title}
        status={deleted ? "Account deleted" : banned ? "Account banned" : "Account suspended"}
        lead={lock.sub}
        meta={meta}
        blocks={[
          {
            label: "Why this happened",
            body: (
              <>
                <Prose className="text-subhead leading-relaxed">
                  {reason || "A decision on this account closed access. Its reason is on the account record, and support can read it back to you."}
                </Prose>
                <Prose className="text-subhead leading-relaxed">
                  A closure is the strongest step an account can be held at. While it stands you cannot sign in, post, reply, message, or use any part of the account from any device.
                </Prose>
                <Prose className="text-subhead leading-relaxed">
                  {deleted
                    ? "This closure is permanent. The account is not coming back, and the way forward is a conversation with support, not a sign-in."
                    : suspended
                      ? `This suspension has an end date${untilMs ? ` of ${formatDate(untilMs)}` : ""}. Until then the account is closed; when the date passes, access returns unless a new decision extends or changes it.`
                      : "This ban has no end date shown here. It stands until a review changes it, which is why an appeal is the way forward."}
                </Prose>
                <Prose className="text-subhead leading-relaxed">
                  {deleted
                    ? "Nothing here can be reactivated from this screen."
                    : "Nothing has been deleted. Your posts, photos, replies, messages, followers and settings remain on the account while it is closed, and other devices were signed out when it started."}
                </Prose>
                <Prose className="text-subhead leading-relaxed">
                  Opening another account to work around the closure is not allowed. It can be treated as the same account and can extend the closure.
                </Prose>
                <Prose className="text-small leading-relaxed">
                  Read about <a href="https://docs.tirbeo.com/guidelines/account-integrity" target="_blank" rel="noreferrer" className="text-link underline">account integrity</a>, how <a href="https://docs.tirbeo.com/guidelines/appeals" target="_blank" rel="noreferrer" className="text-link underline">appeals</a> work, or <a href="https://docs.tirbeo.com/guidelines/support" target="_blank" rel="noreferrer" className="text-link underline">contact support</a> if you think this is a mistake.
                </Prose>
              </>
            ),
          },
          ...(deleted ? [] : [{
            label: "Not allowed",
            body: (
              <StatementProhibitions
                items={[
                  suspended
                    ? "Signing in until the suspension ends or is lifted."
                    : "Signing in or using this account while the ban stands.",
                  "Opening another account to work around the closure.",
                  "Asking someone else to post, message or act for you on this account.",
                ]}
              />
            ),
          }]),
          {
            label: "What this means",
            body: deleted ? (
              <>
                <Prose className="text-subhead leading-relaxed">The account and everything saved to it have been removed. Your profile, posts, messages and settings are no longer available on the service.</Prose>
                <Prose className="text-subhead leading-relaxed">Some records can outlive the account where the law, fraud prevention or a safety review requires it, and backup copies expire on their own schedule. If you think this closure is a mistake, write to support below — a person reads every message.</Prose>
              </>
            ) : (
              <>
                <Prose className="text-subhead leading-relaxed">Nothing has been deleted. The account is closed to you until the decision changes; your content, followers and settings remain on it.</Prose>
                <Prose className="text-subhead leading-relaxed">Other devices were signed out and stay signed out. Opening another account to get around the closure is not allowed and can extend it.</Prose>
              </>
            ),
          },
          {
            label: "What you can do",
            body: appealable ? (
              filed ? (
                <>
                  <Prose className="text-subhead leading-relaxed">Your appeal has been filed and is waiting on review. You can still write to support below if you have more to add.</Prose>
                  <Prose className="text-subhead leading-relaxed">Include your reference code, the dates on this page, and anything that helps a reviewer see what you think was misread.</Prose>
                </>
              ) : (
                <>
                  <Prose className="text-subhead leading-relaxed">You can appeal this decision below, or write to support. Setting the decision aside stops it blocking the account, but it stays listed under Account status.</Prose>
                  <Prose className="text-subhead leading-relaxed">An appeal should include what happened, what you think was misread, and any dates, links or context that help. Only what you write and the decision itself go to the reviewer.</Prose>
                </>
              )
            ) : (
              <>
                <Prose className="text-subhead leading-relaxed">Write to support below. Include your reference code and the dates on this page, and a person will explain what remains and whether anything can be reviewed.</Prose>
                <Prose className="text-subhead leading-relaxed">A deleted account cannot be reactivated from here, so support is the only way this closure can speak to anyone.</Prose>
              </>
            ),
          },
        ]}
        actions={
          <StatementActions
            /* Nothing loud for a closure that cannot be undone from here: a
               deleted account has no action worth shouting, and support is the
               only way it can speak to anyone. */
            primary={
              appealable && !filed ? (
                <Full label="Appeal this decision" onClick={() => setSheetOpen(true)} />
              ) : null
            }
            secondary={[
              <button
                key="learn"
                type="button"
                onClick={() => setInfoOpen(true)}
                className="text-footnote font-medium text-link underline"
              >
                Learn more
              </button>,
              <SupportPill key="support" refCode={refCode} subject="Closed account" lines={supportLines} />,
            ]}
            quiet={<SignOutPill />}
          />
        }
      />

      {sheetOpen ? (
        <ReviewSheet
          ask="What happened, in your own words — and what you think was misread."
          busy={busy}
          onClose={() => setSheetOpen(false)}
          onFiled={send}
        />
      ) : null}

      {infoOpen ? (
        <Sheet title="About this decision" onClose={() => setInfoOpen(false)}>
          <div className="space-y-3 text-small leading-relaxed text-fg">
            <p>
              {reason || "A decision on this account closed access. Its reason is on the account record."}
            </p>
            <p className="text-small leading-relaxed">
              Read about <a href="https://docs.tirbeo.com/guidelines/account-integrity" target="_blank" rel="noreferrer" className="text-link underline">account integrity</a>, how <a href="https://docs.tirbeo.com/guidelines/appeals" target="_blank" rel="noreferrer" className="text-link underline">appeals</a> work, or <a href="https://docs.tirbeo.com/guidelines/support" target="_blank" rel="noreferrer" className="text-link underline">contact support</a>.
            </p>
            <p className="text-text-3">
              If you think this is a mistake, write to support below. A person reads every message.
            </p>
          </div>
        </Sheet>
      ) : null}
    </>
  );
}

/* ── 4. The account open again ─────────────────────────────────── */

function BackAgain({ welcome }: { welcome: Welcome }) {
  const router = useRouter();
  const paused = welcome.kind === "reactivated";

  function done() {
    clearWelcome();
    router.replace("/settings");
  }

  return (
    <StatementScreen
      title={paused ? "You're back" : "Your account stays open"}
      status={paused ? "Account open" : "Deletion cancelled"}
      lead={
        paused
          ? "The pause is over. The profile is public again and everything is where you left it."
          : "The deletion request has been called off, and the clock stopped with it."
      }
      meta={
        <>
          {paused ? "Paused on " : "Asked to close on "}
          {formatDate(welcome.from)} · {ago(welcome.from)}
        </>
      }
      mark={<BackMark />}
      blocks={[
        {
          label: "What this means",
          body: paused ? (
            <>
              <Prose>Nothing was deleted while paused. Your posts, photos, replies, messages, followers and settings are exactly as you left them.</Prose>
              <Prose>The profile is public again and posts and messages reach people as before. Other devices were signed out when the pause started and will need your password again.</Prose>
            </>
          ) : (
            <>
              <Prose>The deletion never ran — nothing was removed, and the account is open with everything as it was.</Prose>
              <Prose>The old request is not reused. Asking to close the account later starts a fresh {GRACE_DAYS}-day window.</Prose>
            </>
          ),
        },
      ]}
      actions={<StatementActions primary={<Full label="Done" onClick={done} />} />}
    />
  );
}

function ReviewSheet({
  ask,
  busy = false,
  onClose,
  onFiled,
}: {
  ask: string;
  busy?: boolean;
  onClose: () => void;
  onFiled: (note: string) => void;
}) {
  const [note, setNote] = useState("");
  const trimmed = note.trim();
  const short = trimmed.length < MIN_CHARS;

  return (
    <Sheet
      title="Appeal this decision"
      description={ask}
      onClose={onClose}
      footer={
        <SheetActions
          cancelLabel="Cancel"
          onCancel={onClose}
          confirmLabel={busy ? "Sending…" : "Send appeal"}
          loading={busy}
          onConfirm={() => { if (!busy) onFiled(trimmed); }}
          disabled={short || busy}
        />
      }
    >
      <div className="-mx-4 sm:-mx-5">
        <Field
          label="Your explanation"
          hint={
            short
              ? `${MIN_CHARS - trimmed.length} more characters before this can be read as an answer.`
              : "Only what you write here and the decision itself go to the reviewer."
          }
          action={
            <span className="text-caption1 tabular-nums text-muted">
              {trimmed.length}/{MAX_CHARS}
            </span>
          }
        >
          <Textarea
            value={note}
            maxLength={MAX_CHARS}
            rows={7}
            placeholder="What happened, in your own words — and what you think was misread."
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>
      </div>
    </Sheet>
  );
}
