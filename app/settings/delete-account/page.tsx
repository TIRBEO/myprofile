"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { OtpInput } from "@/components/otp-input";
import { Button, Sheet, SheetActions } from "@/components/ig-ui";
import { Group, Helper, PageSkeleton, PillButton, PillStack, SettingsPage, StaticRow } from "@/components/settings-shell";
import { GRACE_DAYS, countdownLabel } from "@/lib/delete-account";
import { apiCancelDeletion, apiRequestDeletionCode, apiVerifyDeletion, useAccountState } from "@/lib/account-lifecycle";
import { useReauthGuard } from "@/components/reauth-sheet";
import { wasDeclined } from "@/lib/reauth";
import { formatDate } from "@/lib/dates";
import { trackError, trackEvent, withRef } from "@/lib/telemetry";
import { useToast } from "@/lib/use-toast";
import { haptic } from "@/lib/haptics";

/* ═══════════════════════════════════════════════════════════════════
   Delete account

   Three sentences about what deleting means, the date it becomes final, and
   one red button. The button doesn't delete anything — it opens the last two
   steps, the warning and then the emailed code, as a sheet on top of this
   page.

   It used to be a page of its own, and that was wrong twice over. An address
   whose meaning depends on a step you may not have taken can be typed cold,
   and a cold type landed on "Email me the code" — a real deletion code in
   someone's inbox, from a page two clicks' worth of warnings away. And once
   a deletion was scheduled this page became the way back: one clean card
   with the date and the cancel.

   So the warning is here, in the sheet, under the button that asked for it.
   The brain's rate limit and its one-shot code are what gate the deletion;
   a URL never was, and isn't any more.
   ═══════════════════════════════════════════════════════════════════ */

/** The gap the account enforces between two codes, and the wait this sheet
    counts while it holds the one it already sent. */
const CODE_SECONDS = 30;

const BLANK_CODE = ["", "", "", "", "", ""];

export default function DeleteAccountPage() {
  const { state, loading } = useAccountState();
  const [busy, setBusy] = useState(false);
  const [deletionOpen, setDeletionOpen] = useState(false);
  const router = useRouter();
  const toast = useToast();

  /* The schedule is read from the account, so this page and the lock screen
     can never disagree about whether a deletion is running. */
  const finalAt =
    state?.deletionPending && state.deletionFinalAt ? Date.parse(state.deletionFinalAt) : null;

  if (loading) return <PageSkeleton title="Delete account" sections={2} />;

  async function doCancel() {
    if (busy) return;
    setBusy(true);
    try {
      await apiCancelDeletion();
      trackEvent("settings.account_deletion_cancelled", { detail: "delete_account_page" });
      haptic("success");
      toast.info("Deletion cancelled — your account stays open");
    } catch (err) {
      trackError("delete-account.cancel", err);
      toast.error(
        withRef(
          err instanceof Error && err.message
            ? err.message
            : "Couldn't cancel the deletion — please try again",
          err,
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  if (finalAt !== null) {
    const over = Date.now() >= finalAt;
    return (
      <SettingsPage title="Delete account">
        {/* The same card the lock screen shows, so the page and the screen it
            hands over to read as one thing. */}
        <div className="mt-3 rounded-2xl border border-border bg-card px-5 py-5 sm:px-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-2 px-3 py-1.5 text-footnote font-medium text-muted">
            <span aria-hidden className="size-2 rounded-full bg-amber-500" />
            {over ? "Window closed" : "Scheduled deletion"}
          </span>
          <h2 className="mt-4 text-title3 leading-tight font-semibold tracking-[-0.02em]">
            {over ? "This close has become final" : `Closes on ${formatDate(finalAt)}`}
          </h2>
          <p className="mt-2 text-subhead leading-relaxed text-muted">
            {over
              ? "The window has run out. Sign in to start again, or write to support@tirbeo.com if you believe this is wrong."
              : `Nothing has been deleted yet. ${countdownLabel(finalAt)} left to change your mind — cancelling stops the clock entirely.`}
          </p>
          {!over ? (
            <Button
              variant="primary"
              block
              className="mt-5"
              loading={busy}
              onClick={doCancel}
            >
              {busy ? "Cancelling…" : "Cancel deletion and keep my account"}
            </Button>
          ) : null}
        </div>
      </SettingsPage>
    );
  }

  /* Before there is a request, the account has no date to give, so this is the
     window the page promised rather than the one the server set. */
  const closeDay = Date.now() + GRACE_DAYS * 86_400_000;

  return (
    <SettingsPage title="Delete account">
      <div className="mt-3 rounded-2xl border border-border bg-card px-5 py-5 sm:px-6">
        <p className="text-subhead leading-[1.65] text-muted">
          Deleting your account is permanent. Your profile, your details and everything saved to it
          are removed, and every device is signed out. You&apos;ll have <span className="font-medium text-fg">{GRACE_DAYS} days</span> to
          change your mind — after {formatDate(closeDay)}, nothing can be restored, not even by
          support.
        </p>
        <p className="mt-3 text-subhead leading-[1.65] text-muted">
          If you want a copy of anything,{' '}
          <Link href="/settings/download-data" className="font-semibold text-fg underline underline-offset-2">
            download your data
          </Link>{' '}
          first.
        </p>
      </div>

      <PillStack>
        <PillButton
          tone="danger"
          label="Delete my account"
          sub={`Starts the ${GRACE_DAYS}-day window. The last step is a code to your sign-in email.`}
          onClick={() => {
            haptic("heavy");
            setDeletionOpen(true);
          }}
        />
        <PillButton
          tone="outline"
          label="Deactivate instead"
          sub="Nothing is removed — the profile just hides until you sign in again."
          onClick={() => {
            haptic("light");
            router.push("/settings/deactivate");
          }}
        />
      </PillStack>

      {/* Rendered conditionally so closing it costs nothing: the code and the
          countdown are gone with the sheet, and starting again starts at the
          warning. */}
      {deletionOpen ? (
        <DeletionSheet closeDay={closeDay} onClose={() => setDeletionOpen(false)} />
      ) : null}
    </SettingsPage>
  );
}

/* ── The last two steps ───────────────────────────────────────────
   One sheet, two screens. The first is the warning and nothing else; the
   second is the code, and it only exists once the account has actually
   mailed one. Showing the boxes beside the warning meant six empty squares
   for digits that were still in nobody's inbox, and a page of text repeated
   behind a scrim where it had just been read.

   Going back is the Back button, or closing the sheet; the code that was
   already sent stays sent — asking for a second one inside the wait is the
   account's problem, not this sheet's.
   ───────────────────────────────────────────────────────────────── */

function DeletionSheet({ closeDay, onClose }: { closeDay: number; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const { guard, reauthDialog } = useReauthGuard();
  /** Which of the sheet's two screens is up. */
  const [stage, setStage] = useState<"warn" | "code">("warn");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState<string[]>(BLANK_CODE);
  const [againIn, setAgainIn] = useState(0);
  /** The masked address the account said it mailed, once it has mailed one.
      Nothing here names an inbox before that. */
  const [sentTo, setSentTo] = useState<string | null>(null);
  /** A code request or a verify in flight — the buttons that start one are
      disabled until it answers, so nobody presses "delete" twice. */
  const [busy, setBusy] = useState(false);
  /** The account's own words for why nothing happened: no address to mail,
      a code asked for too soon, a code that isn't right. */
  const [error, setError] = useState<string | null>(null);
  /** Kept so the timers a sheet unmounts mid-countdown can't fire into it.
      Re-armed on every mount: Strict Mode runs mount → cleanup → mount on the
      same instance, and a cleanup-only effect would leave this false forever
      — every awaited reply then looked like a dead sheet and was dropped,
      which is how a 200 "code sent" left the button spinning in "Sending…". */
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => { live.current = false; };
  }, []);

  useEffect(() => {
    if (!againIn) return;
    const id = window.setTimeout(() => setAgainIn((n) => n - 1), 1000);
    return () => window.clearTimeout(id);
  }, [againIn]);

  const codeFull = code.every((d) => d);

  /** Ask the account for a code. This is the only thing that puts mail on its
      way, so it answers with the address that got it. */
  async function request(): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setError(null);
    setCode(BLANK_CODE);
    try {
      const reply = await apiRequestDeletionCode();
      if (!live.current) return false;
      setSentTo(reply.email || null);
      setSent(true);
      setStage("code");
      setAgainIn(CODE_SECONDS);
      trackEvent("settings.deletion_code_requested");
      toast.info(reply.message);
      return true;
    } catch (err) {
      if (!live.current) return false;
      haptic("error");
      trackError("delete-account.request-code", err);
      setError(
        withRef(
          err instanceof Error && err.message
            ? err.message
            : "The account couldn’t send the code right now. Nothing was deleted.",
          err,
        ),
      );
      return false;
    } finally {
      if (live.current) setBusy(false);
    }
  }

  /** Hand the code to the account. Only a code it recognises schedules
      anything — and the code alone isn't the whole answer: the account also
      wants a fresh proof it's really the person (password, authenticator or
      emailed code), which `guard` collects in its own dialog when the first
      attempt comes back refused. Anything else leaves the account exactly as
      it is, with the reason on the sheet. */
  async function verify() {
    if (!codeFull || busy) return;
    setBusy(true);
    setError(null);
    try {
      await guard((proof) => apiVerifyDeletion(code.join(""), null, proof));
      if (!live.current) return;
      trackEvent("settings.account_deletion_requested");
      haptic("heavy");
      toast.info("Deletion scheduled");
      /* The account closes to the countdown the moment this is asked for, and
         the gate puts that screen up over whatever address this was on. */
      router.replace("/settings");
    } catch (err) {
      if (!live.current) return;
      // Walking away from the proof changes nothing — the sheet stays open
      // with the code typed, ready to try again.
      if (wasDeclined(err)) {
        setBusy(false);
        return;
      }
      haptic("error");
      trackError("delete-account.verify", err);
      setCode(BLANK_CODE);
      setError(
        withRef(
          err instanceof Error && err.message ? err.message : "That code couldn’t be checked",
          err,
        ),
      );
    } finally {
      if (live.current) setBusy(false);
    }
  }

  const onCode = stage === "code";
  const confirmLabel = busy
    ? onCode
      ? "Checking the code…"
      : "Sending the code…"
    : onCode
      ? "Yes, delete my account"
      : sent
        ? "Continue"
        : "Email me the code";

  return (
    <Sheet
      title={onCode ? "Enter the code" : "Before you go"}
      description={
        onCode ? (
          sentTo ? (
            <>
              We sent a 6-digit code to{" "}
              <span className="font-semibold text-fg">{sentTo}</span>. It works once.
            </>
          ) : (
            "We sent a 6-digit code to the address you sign in with. It works once."
          )
        ) : (
          "Nothing is deleted by opening this, or by the button at the bottom of it."
        )
      }
      onClose={onClose}
      footer={
        <SheetActions
          cancelLabel={onCode ? "Back" : "Not now"}
          onCancel={() => (onCode ? setStage("warn") : onClose())}
          onConfirm={() => {
            if (onCode) {
              void verify();
              return;
            }
            if (sent) {
              setStage("code");
              return;
            }
            haptic("heavy");
            void request();
          }}
          confirmLabel={confirmLabel}
          confirmVariant="danger"
          disabled={onCode && !codeFull}
          loading={busy}
        />
      }
    >
      {onCode ? (
        <>
          <div className="[&>div]:w-full [&_input]:min-w-0 [&_input]:max-w-12 [&_input]:flex-1">
            <OtpInput value={code} onChange={setCode} onEnter={verify} />
          </div>
          <Button
            variant="link"
            className="mt-3"
            onClick={() => void request()}
            disabled={againIn > 0 || busy}
          >
            {busy
              ? "Sending…"
              : againIn > 0
                ? `Resend code in ${againIn}s`
                : "Didn't get it? Resend code"}
          </Button>
        </>
      ) : (
        <Group>
          <StaticRow
            title="What is removed"
            sub="Your profile, your details and everything saved to the account. Every device is signed out, including this one."
          />
          <StaticRow
            title="When it becomes final"
            sub={`About ${formatDate(closeDay)} — ${GRACE_DAYS} days from the moment the code is spent. Cancel inside that window and the account comes back exactly as it was; after it, nothing can be restored, not by support.`}
          />
        </Group>
      )}

      {error ? <Helper tone="danger">{error}</Helper> : null}

      {/* The proof the account asked for, on its own sheet above this one —
          only the doors this account can actually open. */}
      {reauthDialog}
    </Sheet>
  );
}
