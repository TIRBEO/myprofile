"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Sheet, SheetOption } from "@/components/ig-ui";
import { LoadFailed, TogglePageSkeleton } from "@/components/page-loading";
import {
  ActionRow,
  Group,
  Helper,
  OptionRow,
  SectionTitle,
  SettingsPage,
  ToggleRow,
} from "@/components/settings-shell";
import { ApiError } from "@/lib/api";
import {
  EmailPrefs,
  SummaryFrequency,
  clearingLapsed,
  isPaused,
  pauseLabel,
  peekEmailPrefs,
  readEmailPrefs,
  saveEmailPrefs,
} from "@/lib/notification-prefs";
import { useToast } from "@/lib/use-toast";
import { usePageRefresh } from "@/lib/page-refresh";
import { useRevalidate } from "@/lib/revalidate";

/* ═══════════════════════════════════════════════════════════════════
   Email preferences.

   Every answer here is the account's, read from and written to the brain
   over /api/notifications/prefs — no localStorage, no laptop-specific copy.
   "Pause all" is the master switch (`emailPaused` + `emailPausedUntil`),
   and while it holds the choices below are held still: they are kept in the
   account exactly as they were, they cannot be changed while nothing is
   being sent, and they come back as they were when the pause ends. The
   duration is read back as the time actually left, and the page says out
   loud that only sign-in codes and critical security alerts still arrive
   while the pause holds, because that is exactly what the senders do.
   ═══════════════════════════════════════════════════════════════════ */

const PAUSE_DURATIONS: { label: string; ms: number }[] = [
  { label: "For 1 day", ms: 24 * 60 * 60_000 },
  { label: "For 1 week", ms: 7 * 24 * 60 * 60_000 },
  { label: "For 1 month", ms: 30 * 24 * 60 * 60_000 },
  { label: "For 1 year", ms: 365 * 24 * 60 * 60_000 },
  { label: "Until I turn it back on", ms: -1 },
];

const FREQUENCIES: { value: SummaryFrequency; label: string; sub: string }[] = [
  { value: "daily", label: "Once a day", sub: "The recap arrives every day." },
  { value: "weekly", label: "Once a week", sub: "One recap a week with your highlights." },
  { value: "monthly", label: "Once a month", sub: "A monthly look back at your activity and milestones." },
];

/* Quiet hours are chosen a whole hour at a time — the window is there to
   protect sleep, not to shave minutes off it. The stored value is "HH:MM"
   exactly as the sender's clock math reads it. */
const HOURS: { value: string; label: string }[] = Array.from({ length: 24 }, (_, h) => ({
  value: `${String(h).padStart(2, "0")}:00`,
  label: new Date(2000, 0, 1, h).toLocaleTimeString([], { hour: "numeric" }),
}));

function hourLabel(value: string): string {
  return HOURS.find((h) => h.value === value)?.label ?? value;
}

export default function EmailPreferencesPage() {
  /* null = the account's answer hasn't been read yet. The switches wait for
     it rather than painting defaults and correcting themselves. A failed
     read is kept apart from an empty one, so the page can say which. */
  const [prefs, setPrefs] = useState<EmailPrefs | null>(() => peekEmailPrefs());
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  /** Synchronous copy of `pending` for callbacks that outlive a render. */
  const pendingRef = useRef(false);
  const [pauseSheet, setPauseSheet] = useState(false);
  const [quietSheet, setQuietSheet] = useState<null | "start" | "end">(null);
  const [now, setNow] = useState(() => Date.now());
  const toast = useToast();

  /* One read, shared: this page and the settings hub ask the same question of
     the same endpoint, and a mount that happens twice in dev must not fetch
     twice. `load(true)` is the pull-to-refresh path, which means "ask the
     account again". */
  const load = useCallback((refresh = false) => {
    /* A page mount is not a reason to blank switches we already know: the
       shared read hands back the last answer, and this revalidates behind it.
       Only a visit with nothing in memory waits on the skeleton. */
    if (!peekEmailPrefs()) setPrefs(null);
    setLoadError(null);
    readEmailPrefs({ refresh })
      .then((next) => {
        // A save that started while this was in the air is newer than this
        // answer; its own reply settles the screen.
        if (!pendingRef.current) setPrefs(next);
      })
      .catch((err) => {
        setLoadError(
          err instanceof ApiError && err.message
            ? err.message
            : "Your email preferences couldn't be read from your account.",
        );
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  usePageRefresh(() => load(true));

  /* The same choices can move on another device while this screen sits open.
     Re-ask on a slow timer and whenever the tab comes back to the foreground —
     never blanking the page, never clobbering a write still in the air. */
  useRevalidate(async () => {
    if (pendingRef.current) return;
    try {
      const next = await readEmailPrefs({ refresh: true });
      if (!pendingRef.current) setPrefs(next);
    } catch {
      /* keep the last answer; the strip and pull-to-refresh cover outages */
    }
  });

  // Re-render on the minute so "Paused until …" and the auto-resume stay honest
  // — an expired emailPausedUntil reads as unpaused here and on the send path.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  /** Write to the account, optimistically, and settle on the server's full
      merged answer. A refused write rolls the control back to the value the
      server actually holds — not to a guess. Returns whether it landed. */
  async function save(patch: Partial<EmailPrefs>): Promise<boolean> {
    const before = prefs;
    // The ref is already true the instant a save starts, so two taps in the
    // same frame cannot both write and then settle on each other's replies.
    if (!before || pendingRef.current) return false;

    /* A pause that ran out on its own leaves the account still saying
       "paused" until something writes. Any write now clears it, so the
       account and the page agree about whether mail is flowing — unless the
       write is about the pause itself, which then decides. */
    const payload: Partial<EmailPrefs> =
      "emailPaused" in patch ? patch : { ...patch, ...clearingLapsed(before, now) };

    pendingRef.current = true;
    setPending(true);
    setPrefs({ ...before, ...payload });
    try {
      setPrefs(await saveEmailPrefs(payload));
      return true;
    } catch (err) {
      setPrefs(before);
      toast.error(
        err instanceof ApiError && err.message
          ? `${err.message} — nothing changed`
          : "The account wouldn't take that change — nothing changed",
      );
      return false;
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  if (loadError)
    return (
      <LoadFailed title="Email preferences" message={loadError} onRetry={() => load(true)} />
    );

  if (!prefs) return <TogglePageSkeleton title="Email preferences" count={4} />;

  const paused = isPaused(prefs, now);

  const indefinite = paused && prefs.emailPausedUntil === null;

  /* The shortest duration option that still covers the remaining pause. */
  const activeMs = indefinite
    ? -1
    : paused
      ? (PAUSE_DURATIONS.find(
          (d) => d.ms !== -1 && (prefs.emailPausedUntil as number) - now <= d.ms,
        )?.ms ?? null)
      : null;

  async function pauseFor(ms: number, label: string) {
    // "Until I turn it back on" is null; every other choice is a real epoch ms
    // the senders compare against their own clock.
    const landed = await save({
      emailPaused: true,
      emailPausedUntil: ms === -1 ? null : Date.now() + ms,
    });
    if (!landed) return;
    setPauseSheet(false);
    toast.error(
      ms === -1
        ? "Emails paused until you turn them back on — sign-in codes and security alerts still arrive"
        : `Emails paused ${label.toLowerCase()} — only sign-in codes and security alerts still arrive`,
    );
  }

  async function resume() {
    const landed = await save({ emailPaused: false, emailPausedUntil: null });
    if (landed)
      toast.success("Emails resumed — the choices below are back as you left them");
  }

  async function pickQuiet(which: "start" | "end", value: string) {
    const landed = await save(
      which === "start" ? { quietHoursStart: value } : { quietHoursEnd: value },
    );
    if (landed) setQuietSheet(null);
  }

  const held = pauseLabel(prefs, now);

  function busyHint() {
    toast.info("One change at a time — the account is still saving this one");
  }

  /* While the pause holds, the rows below are kept in the account exactly as
     they were and cannot be moved: a switch that answers while its answer is
     not being used is a switch that lies. Tapping one says why. */
  function pausedHint() {
    toast.info(
      `Emails are paused ${held} — your choices below are kept as they are, and come back when the pause ends`,
    );
  }

  /** A row below the master switch: held still while the pause holds, and
      never able to answer twice at once. */
  function rowBlocked() {
    if (paused) return pausedHint;
    if (pending) return busyHint;
    return undefined;
  }

  return (
    <SettingsPage title="Email preferences">

      {/* ── The master switch ── */}
      <SectionTitle>Pause everything at once</SectionTitle>
      <Group>
        <ToggleRow
          title="Pause all non-essential emails"
          sub={
            paused
              ? `Paused ${held} — the choices below are held as they are. Tap to resume now.`
              : "Pick how long. They resume on their own when the time is up."
          }
          on={paused}
          disabled={pending}
          busy={pending}
          blockedHint={pending ? busyHint : undefined}
          onChange={(next) => (next ? setPauseSheet(true) : void resume())}
          label="Pause all non-essential emails"
        />
      </Group>
      {paused ? (
        <Helper tone="warn">
          While paused, only sign-in codes and critical security alerts still arrive. The choices
          below are kept in your account exactly as they are — they cannot change while nothing is
          being sent, and they are all still yours when the pause ends.
        </Helper>
      ) : null}

      {/* ── Emails from Tirbeo ── */}
      <SectionTitle>Emails from Tirbeo</SectionTitle>
      <Group>
        <ToggleRow
          title="Account and security emails"
          sub="Sign-in alerts, password changes and other account activity. These can't be turned off."
          on
          disabled
          locked
          blockedHint={() => toast.error("Account and security emails are always sent")}
          onChange={() => {}}
          label="Account and security emails"
        />
        <ToggleRow
          title="Product updates — email"
          sub="Emails about new features, improvements and tips. This switch is the mail only — notices in your bell arrive either way."
          on={prefs.productEmail}
          disabled={pending || paused}
          busy={pending}
          blockedHint={rowBlocked()}
          onChange={async (next) => {
            if (await save({ productEmail: next }))
              toast.toggled(next ? "Product update emails on" : "Product update emails off", next);
          }}
          label="Product updates — email"
        />
        <ToggleRow
          title="Offers and promotions"
          sub="Deals, campaigns and special offers from Tirbeo."
          on={prefs.offersEmail}
          disabled={pending || paused}
          busy={pending}
          blockedHint={rowBlocked()}
          onChange={async (next) => {
            if (await save({ offersEmail: next }))
              toast.toggled(next ? "Offers and promotions on" : "Offers and promotions off", next);
          }}
          label="Offers and promotions"
        />
        <ToggleRow
          title="Tips and inspiration"
          sub="Short guides on settings, privacy and getting around Tirbeo."
          on={prefs.tipsEmail}
          disabled={pending || paused}
          busy={pending}
          blockedHint={rowBlocked()}
          onChange={async (next) => {
            if (await save({ tipsEmail: next }))
              toast.toggled(next ? "Tips and inspiration on" : "Tips and inspiration off", next);
          }}
          label="Tips and inspiration"
        />
      </Group>

      {/* ── Quiet hours ── the window the sender reads before non-essential
          mail, on the account's own clock. Honest wording: mail inside the
          window is not sent at all, not held and delivered later. */}
      <SectionTitle desc={prefs.timezone ? `Non-essential emails are not sent inside this window — timed on your profile's time zone (${prefs.timezone}).` : "Non-essential emails are not sent inside this window — timed on the sender's clock, since your profile carries no time zone."}>
        Quiet hours
      </SectionTitle>
      <Group>
        <ToggleRow
          title="Quiet hours"
          sub={
            prefs.quietHoursEnabled
              ? `No non-essential email between ${hourLabel(prefs.quietHoursStart)} and ${hourLabel(prefs.quietHoursEnd)} — pick the hours below.`
              : "Off — non-essential email can arrive at any hour."
          }
          on={prefs.quietHoursEnabled}
          disabled={pending}
          busy={pending}
          blockedHint={pending ? busyHint : undefined}
          onChange={async (next) => {
            if (await save({ quietHoursEnabled: next }))
              toast.toggled(next ? "Quiet hours on" : "Quiet hours off", next);
          }}
          label="Quiet hours"
        />
        {prefs.quietHoursEnabled ? (
          <>
            <ActionRow
              title="Quiet starts"
              sub={hourLabel(prefs.quietHoursStart)}
              disabled={pending}
              blockedHint={busyHint}
              onClick={() => setQuietSheet("start")}
            />
            <ActionRow
              title="Quiet ends"
              sub={hourLabel(prefs.quietHoursEnd)}
              disabled={pending}
              blockedHint={busyHint}
              onClick={() => setQuietSheet("end")}
            />
          </>
        ) : null}
      </Group>

      {/* ── The account recap: one recurring mail, one switch ── */}
      <SectionTitle desc="One recurring email with your highlights — the weekly summary and the monthly recap are the same letter at two different paces, so there is one switch for it.">
        Account recap
      </SectionTitle>
      <Group>
        <ToggleRow
          title="Account recap email"
          sub={
            paused
              ? "Kept as it is — no recap is sent while the pause holds."
              : prefs.summaryEnabled
                ? `Arrives ${findFrequency(prefs.summaryFrequency).label.toLowerCase()} — pick the pace below.`
                : "Off — no recurring recap email is sent."
          }
          on={prefs.summaryEnabled}
          disabled={pending || paused}
          busy={pending}
          blockedHint={rowBlocked()}
          onChange={async (next) => {
            if (await save({ summaryEnabled: next }))
              toast.toggled(next ? "Account recap on" : "Account recap off", next);
          }}
          label="Account recap email"
        />
      </Group>

      {/* ── How often ── only while the recap itself is on and the pause is not
          holding: a pace for a letter that is never sent is a choice nobody
          can make, and a choice nobody can make is not a choice. */}
      {prefs.summaryEnabled && !paused ? (
        <>
          <SectionTitle desc="The pace at which your account recap arrives. Account and security mail ignores all of it and is sent the moment it happens.">
            How often you receive them
          </SectionTitle>
          <Group>
            {FREQUENCIES.map((f) => (
              <OptionRow
                key={f.value}
                title={f.label}
                sub={f.sub}
                selected={prefs.summaryFrequency === f.value}
                disabled={pending}
                blockedHint={busyHint}
                onSelect={async () => {
                  if (prefs.summaryFrequency === f.value || pending) return;
                  if (await save({ summaryFrequency: f.value }))
                    toast.info(`Account recap ${f.label.toLowerCase()}`);
                }}
              />
            ))}
          </Group>
        </>
      ) : null}
      <Helper className="mt-10">
        Essential emails about your account, security and compliance are always sent — even when
        everything above is off, and even while everything above is paused.
      </Helper>

      {pauseSheet ? (
        <Sheet
          title="Pause emails"
          description="Non-essential emails resume automatically when the time is up."
          onClose={() => setPauseSheet(false)}
        >
          <div
            className="-mx-4 list-divide sm:-mx-5"
            role="radiogroup"
            aria-label="Pause for how long"
          >
            {PAUSE_DURATIONS.map((d) => (
              <SheetOption
                key={d.label}
                selected={d.ms === activeMs}
                onClick={() => void pauseFor(d.ms, d.label)}
              >
                {d.label}
              </SheetOption>
            ))}
          </div>
        </Sheet>
      ) : null}

      {quietSheet ? (
        <Sheet
          title={quietSheet === "start" ? "Quiet hours start" : "Quiet hours end"}
          description="An hour on your account's clock. A window that wraps past midnight is fine — 22:00 to 07:00 means ten quiet hours tonight."
          onClose={() => setQuietSheet(null)}
        >
          <div
            className="-mx-4 max-h-[60vh] overflow-y-auto list-divide sm:-mx-5"
            role="radiogroup"
            aria-label={quietSheet === "start" ? "Quiet hours start" : "Quiet hours end"}
          >
            {HOURS.map((h) => (
              <SheetOption
                key={h.value}
                selected={(quietSheet === "start" ? prefs.quietHoursStart : prefs.quietHoursEnd) === h.value}
                onClick={() => void pickQuiet(quietSheet, h.value)}
              >
                {h.label}
              </SheetOption>
            ))}
          </div>
        </Sheet>
      ) : null}
    </SettingsPage>
  );
}

function findFrequency(value: SummaryFrequency) {
  return FREQUENCIES.find((f) => f.value === value) ?? FREQUENCIES[1];
}
