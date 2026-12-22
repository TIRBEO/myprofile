"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ig-ui";
import { Dropdown } from "@/components/dropdown";
import { LoadFailed, TogglePageSkeleton } from "@/components/page-loading";
import { Helper, SectionTitle, SettingsPage, ToggleRow } from "@/components/settings-shell";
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
   Chooses are inline form controls (dropdown inputs and switches) in the
   same design as Edit profile: no popup sheets.
   ═══════════════════════════════════════════════════════════════════ */

const PAUSE_DURATIONS: { label: string; ms: number }[] = [
  { label: "For 1 day", ms: 24 * 60 * 60_000 },
  { label: "For 1 week", ms: 7 * 24 * 60 * 60_000 },
  { label: "For 1 month", ms: 30 * 24 * 60 * 60_000 },
  { label: "For 1 year", ms: 365 * 24 * 60 * 60_000 },
  { label: "Until I turn it back on", ms: -1 },
];

const FREQUENCIES: { value: SummaryFrequency; label: string }[] = [
  { value: "daily", label: "Once a day" },
  { value: "weekly", label: "Once a week" },
  { value: "monthly", label: "Once a month" },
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

function findFrequency(value: SummaryFrequency) {
  return FREQUENCIES.find((f) => f.value === value) ?? FREQUENCIES[1];
}

/** A labelled dropdown, using the shared accounts-style picker. */
function SelectField({
  label,
  value,
  placeholder = "Choose",
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  options: { value: string; label: string }[];
  disabled?: boolean;
  onChange: (next: string) => void;
}) {
  return (
    <div className="block">
      <span className="tb-label">{label}</span>
      <Dropdown
        label={label}
        placeholder={placeholder}
        options={options}
        value={value}
        disabled={disabled}
        onSelect={onChange}
      />
    </div>
  );
}

export default function EmailPreferencesPage() {
  const [prefs, setPrefs] = useState<EmailPrefs | null>(() => peekEmailPrefs());
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const [now, setNow] = useState(() => Date.now());
  const toast = useToast();

  const load = useCallback((refresh = false) => {
    if (!peekEmailPrefs()) setPrefs(null);
    setLoadError(null);
    readEmailPrefs({ refresh })
      .then((next) => {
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
    if (!before || pendingRef.current) return false;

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
  const activeMs = indefinite
    ? -1
    : paused
      ? (PAUSE_DURATIONS.find(
          (d) => d.ms !== -1 && (prefs.emailPausedUntil as number) - now <= d.ms,
        )?.ms ?? null)
      : null;

  async function pauseFor(ms: number, label: string) {
    const landed = await save({
      emailPaused: true,
      emailPausedUntil: ms === -1 ? null : Date.now() + ms,
    });
    if (!landed) return;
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
    await save(which === "start" ? { quietHoursStart: value } : { quietHoursEnd: value });
  }

  const held = pauseLabel(prefs, now);

  function busyHint() {
    toast.info("One change at a time — the account is still saving this one");
  }

  function pausedHint() {
    toast.info(
      `Emails are paused ${held} — your choices below are kept as they are, and come back when the pause ends`,
    );
  }

  function rowBlocked() {
    if (paused) return pausedHint;
    if (pending) return busyHint;
    return undefined;
  }

  return (
    <SettingsPage title="Email preferences" wide>
      <div className="ep-form">
        {/* ── The master switch ── */}
        <section>
          <SectionTitle desc="Pick how long. They resume on their own when the time is up.">
            Pause everything at once
          </SectionTitle>
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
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
              onChange={(next) => (next ? void pauseFor(PAUSE_DURATIONS[1].ms, PAUSE_DURATIONS[1].label) : void resume())}
              label="Pause all non-essential emails"
            />
          </div>

          {paused ? (
            <>
              <div className="mt-5 grid gap-6 sm:grid-cols-2 [&>*]:min-w-0">
                <SelectField
                  label="Pause for"
                  value={activeMs === null ? "" : String(activeMs)}
                  placeholder="Time left"
                  disabled={pending}
                  options={PAUSE_DURATIONS.map((d) => ({ value: String(d.ms), label: d.label }))}
                  onChange={(v) => {
                    const d = PAUSE_DURATIONS.find((x) => String(x.ms) === v);
                    if (d) void pauseFor(d.ms, d.label);
                  }}
                />
                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    block
                    disabled={pending}
                    onClick={() => void resume()}
                    className="h-14 text-headline"
                  >
                    Resume now
                  </Button>
                </div>
              </div>
              <Helper tone="warn">
                While paused, only sign-in codes and critical security alerts still arrive. The
                choices below are kept in your account exactly as they are.
              </Helper>
            </>
          ) : null}
        </section>

        {/* ── Emails from Tirbeo ── */}
        <section className="mt-10 border-t border-divider pt-8">
          <SectionTitle desc="Choose which non-essential emails Tirbeo sends you.">
            Emails from Tirbeo
          </SectionTitle>
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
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
              sub="Emails about new features, improvements and tips."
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
          </div>
        </section>

        {/* ── Quiet hours ── */}
        <section className="mt-10 border-t border-divider pt-8">
          <SectionTitle
            desc={
              prefs.timezone
                ? `Non-essential emails are not sent inside this window — timed on your profile's time zone (${prefs.timezone}).`
                : "Non-essential emails are not sent inside this window — timed on the sender's clock, since your profile carries no time zone."
            }
          >
            Quiet hours
          </SectionTitle>
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <ToggleRow
              title="Quiet hours"
              sub={
                prefs.quietHoursEnabled
                  ? `No non-essential email between ${hourLabel(prefs.quietHoursStart)} and ${hourLabel(prefs.quietHoursEnd)}.`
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
          </div>

          {prefs.quietHoursEnabled ? (
            <div className="mt-5 grid gap-6 sm:grid-cols-2 [&>*]:min-w-0">
              <SelectField
                label="Quiet starts"
                value={prefs.quietHoursStart}
                disabled={pending}
                options={HOURS}
                onChange={(v) => void pickQuiet("start", v)}
              />
              <SelectField
                label="Quiet ends"
                value={prefs.quietHoursEnd}
                disabled={pending}
                options={HOURS}
                onChange={(v) => void pickQuiet("end", v)}
              />
            </div>
          ) : null}
        </section>

        {/* ── The account recap ── */}
        <section className="mt-10 border-t border-divider pt-8">
          <SectionTitle desc="One recurring email with your highlights. The weekly summary and the monthly recap are the same letter at two different paces.">
            Account recap
          </SectionTitle>
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <ToggleRow
              title="Account recap email"
              sub={
                paused
                  ? "Kept as it is — no recap is sent while the pause holds."
                  : prefs.summaryEnabled
                    ? `Arrives ${findFrequency(prefs.summaryFrequency).label.toLowerCase()}.`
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
          </div>

          {prefs.summaryEnabled && !paused ? (
            <div className="mt-5 max-w-[420px]">
              <SelectField
                label="How often you receive them"
                value={prefs.summaryFrequency}
                disabled={pending}
                options={FREQUENCIES}
                onChange={async (v) => {
                  const next = v as SummaryFrequency;
                  if (prefs.summaryFrequency === v || pending) return;
                  if (await save({ summaryFrequency: next }))
                    toast.info(`Account recap ${findFrequency(next).label.toLowerCase()}`);
                }}
              />
            </div>
          ) : null}
        </section>

        <Helper className="mt-10 border-t border-divider pt-7">
          Essential emails about your account, security and compliance are always sent — even when
          everything above is off, and even while everything above is paused.
        </Helper>
      </div>
    </SettingsPage>
  );
}
