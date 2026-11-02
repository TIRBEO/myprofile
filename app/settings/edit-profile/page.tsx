"use client";
import { Camera, ChevronDown, ChevronLeft, ChevronRight, Image, Pencil, RotateCcw, RotateCw, SfPhoto } from '@tirbeo/design-tokens';

import type { ChangeEvent, KeyboardEvent, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import {
  Button,
  Chip,
  IconButton,
  Input,
  PILL_BASE,
  PILL_FILL,
  Sheet,
  SheetActions,
  SheetOption,
  Textarea,
  cn,
} from "@/components/ig-ui";
import { PageSkeleton, SettingsPage } from "@/components/settings-shell";
import { RandomAvatar } from "@/components/random-avatar";
import {
  DEFAULT_PROFILE,
  persistProfile,
  readProfile,
  slugOf,
  syncProfile,
  type Profile,
} from "@/lib/profile";
import { formatDate, monthNames, weekdayNames } from "@/lib/dates";
import { checkUsername, type UsernameStatus } from "@/lib/api-client";
import { useToast } from "@/lib/use-toast";
import { haptic } from "@/lib/haptics";
import { trackError, trackEvent } from "@/lib/telemetry";
import { usePageRefresh } from "@/lib/page-refresh";


/* ═══════════════════════════════════════════════════════════════════
   Edit profile — same pattern as Personal details.

   The card is a read-only preview. Pressing Edit opens one popup
   with every field and both uploads. Pronouns, gender and the date
   of birth open their own sub-popup on top — picking something
   drops you back into the edit popup with the new value. Save
   writes it all at once, to the account.
   ═══════════════════════════════════════════════════════════════════ */

const PHOTO_LIMIT = 5 * 1024 * 1024;

/* The gender choices, in the words the signup wizard shows too:
   `apps/accounts/src/lib/profile-fields.ts` mirrors this array byte-for-byte
   and stores the *label* on the account row, so the answer a person picks at
   signup is selected here rather than read back as blank. There is no package
   both apps import, so the lists are kept identical by hand and
   `apps/api/tests/work-fields.test.ts` fails if they drift. */
const GENDERS = ["Female", "Male", "Non-binary", "Prefer not to say"];
const PRONOUNS = ["Prefer not to say", "He/him", "She/her", "They/them"];
/* A bio is a few sentences about a person, not a tweet: it runs to several
   paragraphs, so the field has room for them and the preview can be opened. */
const BIO_MAX = 2000;
/** The location column is `varchar(120)` on the row. Cutting the box off at the
    same width is what keeps an over-long answer from being a note the person
    has to go looking for — the keyboard simply stops. */
const LOCATION_MAX = 120;
/** Where the preview stops until it's asked for — five lines of a bio is
    already more than a row in the list above it could carry. */
const BIO_LINES = 5;

const prettyDate = (iso: string) => {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return formatDate(d.getTime());
};

type Sub = "pronouns" | "gender" | "dob" | null;

/* The editable slice of a saved profile, flattened to strings for the draft. */
const toDraft = (p: Profile): Record<string, string> => ({
  name: p.name ?? "",
  username: p.username ?? "",
  pronouns: p.pronouns ?? "",
  location: p.location ?? "",
  dob: p.dob ?? "",
  gender: p.gender ?? "",
  bio: p.bio ?? "",
  photo: p.photo ?? "",
  banner: p.banner ?? "",
});

const REQUIRED = ["name", "username", "pronouns", "location", "dob", "gender"] as const;
type ReqKey = (typeof REQUIRED)[number];

const REQ_LABELS: Record<ReqKey, string> = {
  name: "Full name",
  username: "Username",
  pronouns: "Pronouns",
  location: "Location",
  dob: "Date of birth",
  gender: "Gender",
};

type UsernameCheck = UsernameStatus | "idle" | "checking";

const USERNAME_NOTES: Partial<Record<UsernameCheck, string>> = {
  checking: "Checking that username…",
  available: "That username is free.",
  taken: "That username is taken — try another.",
  reserved: "That username is reserved by Tirbeo.",
  invalid: "3–30 characters: letters, numbers, hyphens or underscores.",
};

export default function EditProfilePage() {
  const [form, setForm] = useState<Profile>(DEFAULT_PROFILE);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [sub, setSub] = useState<Sub>(null);
  const [editor, setEditor] = useState<{ key: "photo" | "banner"; src: string } | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [nudge, setNudge] = useState(0);
  const [saving, setSaving] = useState(false);
  /** A provider photo the browser blocked (OpaqueResponseBlocking) renders as
      a dead black circle — the address that failed, so a fresh upload after
      it gets its chance to load. The seeded face stands in while it's dead. */
  const [brokenPhoto, setBrokenPhoto] = useState<string | null>(null);
  /** The copy the last sync left — a save only sends what moved since it. */
  const [baseline, setBaseline] = useState<Profile>(DEFAULT_PROFILE);
  /** False while neither the cache nor the account has produced a profile. */
  const [loaded, setLoaded] = useState(false);
  /** The brain's answer on the draft username, checked as it's typed. */
  const [usernameStatus, setUsernameStatus] = useState<UsernameCheck>("idle");

  useEffect(() => {
    if (!nudge) return;
    const t = setTimeout(() => setNudge(0), 500);
    return () => clearTimeout(t);
  }, [nudge]);

  /* Only a changed username needs asking about — the one on the account is,
     by definition, available to this account. Debounced so a fast typist
     pays one check, not ten. A check that fails to answer says nothing and
     blocks nothing: the save path validates the same way server-side. */
  useEffect(() => {
    const wanted = slugOf(draft.username ?? "");
    if (!wanted || wanted === form.username) {
      setUsernameStatus("idle");
      return;
    }
    let live = true;
    setUsernameStatus("checking");
    const t = setTimeout(async () => {
      const status = await checkUsername(wanted);
      if (live) setUsernameStatus(status === "error" ? "idle" : status);
    }, 450);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [draft.username, form.username]);
  const toast = useToast();
  const photoRef = useRef<HTMLInputElement>(null);
  const bannerRef = useRef<HTMLInputElement>(null);
  const bioRef = useRef<HTMLTextAreaElement>(null);

  /* A bio is written, not typed into a box that scrolls: the field grows to
     hold every paragraph, up to a sane height, and only then starts scrolling
     on its own. */
  useEffect(() => {
    const el = bioRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 320)}px`;
  }, [draft.bio]);

  /* The server is the store; the local copy is what paints first. When the
     sync lands it replaces the form — unless the reader has started typing, in
     which case their draft is left alone and only the baseline moves. With no
     local copy to paint, the page shows its skeleton until the account has
     answered — an empty form is not a profile. */
  useEffect(() => {
    let alive = true;
    syncProfile().then((merged) => {
      if (!alive || !merged) return;
      setLoaded(true);
      setBaseline(merged);
      setForm(merged);
      setDraft(toDraft(merged));
    });
    const cached = readProfile();
    if (cached.name || cached.username || cached.photo) {
      setForm((current) => (current === DEFAULT_PROFILE ? cached : current));
      setDraft((d) => (Object.keys(d).length ? d : toDraft(cached)));
      setLoaded(true);
    }
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = () => {
    setLoaded(false);
    syncProfile().then((merged) => {
      setLoaded(true);
      if (!merged) return;
      setBaseline(merged);
      setForm(merged);
      setDraft(toDraft(merged));
    });
  };

  usePageRefresh(load);

  /* One record for the whole app: what is saved here is what the rail prints
     and what an archive exports, so the two can't drift apart. The write
     goes through the profile endpoint; fields the account row can't hold
     stay in the local copy and are reported in the save outcome. */
  async function commit(next: Profile) {
    setSaving(true);
    const result = await persistProfile(baseline, next);
    setSaving(false);
    if (!result.ok) {
      if (result.errors) {
        trackEvent("settings.profile_save_failed", {
          detail: "invalid",
          metadata: { fields: Object.keys(result.errors) },
        });
        toast.error(Object.values(result.errors)[0] ?? "Some fields need attention");
      } else {
        trackError("edit-profile.commit", new Error(result.message ?? "profile save refused"));
        haptic("error");
        toast.error(result.message ?? "The change could not be saved.");
      }
      return false;
    }
    setBaseline(result.outcome.profile);
    setForm(result.outcome.profile);
    trackEvent("settings.profile_updated", {
      metadata: { unsupported: result.outcome.unsupported.length },
    });
    if (result.outcome.unsupported.length > 0) {
      toast.error(
        `Saved — kept on this device only: ${result.outcome.unsupported.join(", ")}`,
      );
    } else {
      toast.success("Profile saved");
    }
    return true;
  }

  /* ── Inline editing — the form is always live; "Discard" re-seeds it from
         what is saved, and Save writes once. No popup to open or close. ── */

  function resetForm() {
    setDraft(toDraft(form));
    setAttempted(false);
    setSub(null);
    haptic("light");
  }

  /* Enter in a single-line field means "save", the way the old sheet worked. */
  async function saveOnEnter(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      void (await saveEdit());
    }
  }

  /* Every starred field is compulsory to save — but nothing is forced while
     the person is merely typing: the warnings appear on a save attempt only. */
  const missing = REQUIRED.filter((k) => {
    const v = draft[k] ?? "";
    return k === "username" ? !slugOf(v) : !v.trim();
  });

  const usernameBad =
    usernameStatus === "taken" || usernameStatus === "reserved" || usernameStatus === "invalid";

  function flagMissing() {
    setAttempted(true);
    setNudge((n) => n + 1);
    haptic("error");
    toast.error(`Still needed: ${missing.map((k) => REQ_LABELS[k]).join(", ")}`);
  }

  async function saveEdit(): Promise<boolean> {
    if (missing.length) {
      flagMissing();
      return false;
    }
    if (usernameBad || usernameStatus === "checking") {
      haptic("error");
      toast.error(
        usernameStatus === "checking"
          ? "Hold on — that username is still being checked."
          : (USERNAME_NOTES[usernameStatus] ?? "That username can't be used."),
      );
      return false;
    }
    return commit({
      ...form,
      name: draft.name.trim(),
      username: slugOf(draft.username ?? ""),
      pronouns: draft.pronouns.trim(),
      location: draft.location.trim(),
      dob: draft.dob,
      gender: draft.gender.trim(),
      bio: (draft.bio ?? "").trim(),
      photo: draft.photo || null,
      banner: draft.banner || null,
    });
  }

  function pickImage(key: "photo" | "banner", e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      haptic("error");
      toast.error("That file isn't a photo");
      return;
    }
    if (file.size > PHOTO_LIMIT) {
      haptic("error");
      toast.error("That image is larger than 5 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setEditor({ key, src: String(reader.result) });
    reader.readAsDataURL(file);
  }

  const username = slugOf(form.username) || "username";

  /* The pickers share one sheet, so the list is whatever the open one needs. */
  const subOptions =
    sub === "pronouns"
      ? PRONOUNS
      : sub === "gender"
        ? GENDERS
        : [];

  if (!loaded) return <PageSkeleton title="Edit profile" sections={2} />;

  return (
    <SettingsPage title="Edit profile">
      {/* ══ Edit profile — one inline card, always editable. The cover, the
             face and the identity read as a profile; every field below is a
             live control you type into and save once. No preview-and-popup
             dance: this is how the social app edits its own profile, and it is
             what makes the screen feel like a product rather than a form. ══ */}
      <div className={cn("overflow-hidden rounded-2xl border border-border bg-card", nudge > 0 && "animate-[ig-shake_0.45s_ease-in-out]")}>
        {/* Cover + overlapping avatar */}
        <section>
          <div className="relative h-[132px] sm:h-[168px]">
            {form.banner ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={form.banner} alt="" className="size-full object-cover" />
            ) : (
              <div className="size-full bg-gradient-to-br from-accent/22 via-surface-2 to-surface" aria-hidden />
            )}
            <button
              type="button"
              onClick={() => bannerRef.current?.click()}
              aria-label="Change cover photo"
              className="absolute inset-0 flex items-start justify-end p-3 transition-colors hover:bg-black/10"
            >
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1.5 text-[12.5px] font-semibold text-white backdrop-blur-md">
                <Camera className="size-3.5" /> Cover
              </span>
            </button>
          </div>

          <div className="flex flex-col items-center px-5 text-center">
            <div className="-mt-14 mb-3">
              <button
                type="button"
                onClick={() => photoRef.current?.click()}
                aria-label="Change profile photo"
                className="group relative grid size-[104px] place-items-center overflow-hidden rounded-full border-4 border-card bg-surface-2 shadow-[0_8px_24px_-10px_rgb(0_0_0/0.55)] transition-transform active:scale-95"
              >
                {form.photo && brokenPhoto !== form.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={form.photo}
                    alt=""
                    className="size-full rounded-full object-cover"
                    onError={() => setBrokenPhoto(form.photo)}
                  />
                ) : (
                  <RandomAvatar seed={username} className="size-full" />
                )}
                <span className="pointer-events-none absolute right-1.5 bottom-1.5 grid size-7 place-items-center rounded-full border-[3px] border-card bg-ink text-ink-fg opacity-90">
                  <Camera className="size-3.5" />
                </span>
              </button>
            </div>

            <p className="max-w-[24ch] text-[22px] leading-tight font-bold tracking-[-0.02em] break-words">
              {(form.name ?? "").trim() || <span className="text-muted">Your name</span>}
            </p>
            <p className="mt-0.5 text-[15px] text-muted break-words">@{username}</p>

            {(form.followers > 0 || form.following > 0) && (
              <div className="mt-4 flex items-stretch divide-x divide-border">
                <Stat n={form.followers} label="Followers" />
                <Stat n={form.following} label="Following" />
              </div>
            )}
          </div>
        </section>

        {/* Fields */}
        <div className="mt-6 space-y-5 px-4 pb-2 sm:px-5">
          <Field label="Full name" required showMissing={attempted && missing.includes("name")} missingId="req-name">
            <Input
              aria-label="Full name"
              value={draft.name ?? ""}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setDraft((d) => ({ ...d, name: e.target.value }))}
              onKeyDown={saveOnEnter}
              placeholder="Your name"
              autoFocus
              spellCheck={false}
              invalid={attempted && missing.includes("name")}
              aria-describedby={attempted && missing.includes("name") ? "req-name" : undefined}
            />
          </Field>

          <Field label="Username" required showMissing={attempted && missing.includes("username")} missingId="req-username" hint={usernameStatus !== "idle" ? USERNAME_NOTES[usernameStatus] : undefined} hintBad={usernameBad}>
            <Input
              aria-label="Username"
              value={draft.username ?? ""}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setDraft((d) => ({ ...d, username: e.target.value }))}
              onKeyDown={saveOnEnter}
              placeholder="username"
              spellCheck={false}
              autoCapitalize="none"
              invalid={usernameBad || (attempted && missing.includes("username"))}
              aria-describedby={attempted && missing.includes("username") ? "req-username" : undefined}
            />
          </Field>

          <Field label="Pronouns" required showMissing={attempted && missing.includes("pronouns")} missingId="req-pronouns">
            <PickerField value={draft.pronouns ?? ""} placeholder="Not added" invalid={attempted && missing.includes("pronouns")} onOpen={() => setSub("pronouns")} />
          </Field>

          <Field label="Location" required showMissing={attempted && missing.includes("location")} missingId="req-location">
            <Input
              aria-label="Location"
              value={draft.location ?? ""}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setDraft((d) => ({ ...d, location: e.target.value }))}
              onKeyDown={saveOnEnter}
              placeholder="Kathmandu, Nepal"
              maxLength={LOCATION_MAX}
              spellCheck={false}
              invalid={attempted && missing.includes("location")}
              aria-describedby={attempted && missing.includes("location") ? "req-location" : undefined}
            />
          </Field>

          <Field label="Date of birth" required showMissing={attempted && missing.includes("dob")} missingId="req-dob">
            <PickerField value={prettyDate(draft.dob ?? "")} placeholder="Not set" invalid={attempted && missing.includes("dob")} onOpen={() => setSub("dob")} />
          </Field>

          <Field label="Gender" required showMissing={attempted && missing.includes("gender")} missingId="req-gender">
            <PickerField value={draft.gender ?? ""} placeholder="Not added" invalid={attempted && missing.includes("gender")} onOpen={() => setSub("gender")} />
          </Field>

          <Field
            label="Bio"
            right={<span className="text-[12px] tabular-nums text-muted">{(draft.bio ?? "").length}/{BIO_MAX}</span>}
          >
            <Textarea
              aria-label="Bio"
              ref={bioRef}
              value={draft.bio ?? ""}
              maxLength={BIO_MAX}
              rows={4}
              placeholder="Who you are, in your own words. Line breaks are kept."
              onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setDraft((d) => ({ ...d, bio: e.target.value }))}
            />
          </Field>
        </div>

        {/* Save bar */}
        <div className="sticky bottom-0 mt-4 flex items-center justify-end gap-3 border-t border-divider bg-card/85 px-4 py-3.5 backdrop-blur-md sm:px-5">
          <Button variant="ghost" onClick={resetForm} disabled={saving}>Discard</Button>
          <button
            type="button"
            onClick={() => void saveEdit()}
            disabled={saving}
            className={cn(PILL_BASE, PILL_FILL.primary, "min-w-[128px]")}
          >
            <span className="min-w-0">{saving ? "Saving…" : "Save changes"}</span>
          </button>
        </div>
      </div>

      {/* ══ Sub-popups — sit on top of the edit popup ══ */}
  {(sub === "pronouns" || sub === "gender") && (
    <Sheet
      title={sub === "pronouns" ? "Pronouns" : "Gender"}
      description="Choose one — it lands when you save."
      onClose={() => setSub(null)}
    >
          <div className="-mx-4 list-divide sm:-mx-5">
            {subOptions.map((option) => (
              <SheetOption
                key={option || "none"}
                selected={(draft[sub] ?? "") === option}
                onClick={() => {
                  setDraft((d) => ({ ...d, [sub]: option }));
                  setSub(null);
                }}
              >
                {option || "None"}
              </SheetOption>
            ))}
          </div>
        </Sheet>
      )}

      {sub === "dob" ? (
        <CalendarSheet
          value={draft.dob ?? ""}
          onPick={(iso) => {
            setDraft((d) => ({ ...d, dob: iso }));
            setSub(null);
          }}
          onClear={() => {
            setDraft((d) => ({ ...d, dob: "" }));
            setSub(null);
          }}
          onClose={() => setSub(null)}
        />
      ) : null}

      {/* ══ Image editor — pan, zoom and rotate the picked picture ══ */}
      {editor ? (
        <EditorSheet
          key={editor.src}
          src={editor.src}
          kind={editor.key}
          onCancel={() => setEditor(null)}
          onApply={(dataUrl) => {
            setDraft((d) => ({ ...d, [editor.key]: dataUrl }));
            setEditor(null);
            toast.success(editor.key === "photo" ? "Photo updated" : "Banner updated");
          }}
        />
      ) : null}

      {/* Off-screen but still in the tab order, so each one needs a name of
          its own — a screen reader reaches them directly. */}
      <input
        ref={photoRef}
        type="file"
        accept="image/*"
        aria-label="Choose a new profile photo"
        className="sr-only"
        onChange={(e) => pickImage("photo", e)}
      />
      <input
        ref={bannerRef}
        type="file"
        accept="image/*"
        aria-label="Choose a new banner image"
        className="sr-only"
        onChange={(e) => pickImage("banner", e)}
      />
    </SettingsPage>
  );
}

/* ── Custom date-of-birth calendar ─────────────────────────────── */

const SATURDAY_COL = 6;
const MIN_YEAR = 1900;

const isoOf = (y: number, m: number, d: number) =>
  `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

function CalendarSheet({
  value,
  onPick,
  onClear,
  onClose,
}: {
  value: string;
  onPick: (iso: string) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const today = new Date();
  const todayIso = isoOf(today.getFullYear(), today.getMonth(), today.getDate());
  /* Named in the language the app is set to, Sunday first like the grid. */
  const months = monthNames();
  const weekdays = weekdayNames();
  const maxYear = today.getFullYear() - 13;
  const maxIso = `${maxYear}-12-31`;
  const initial = value ? new Date(`${value}T00:00:00`) : new Date(maxYear, 5, 15);
  const safe = Number.isNaN(initial.getTime()) ? new Date(maxYear, 5, 15) : initial;

  const [view, setView] = useState({
    y: Math.min(safe.getFullYear(), maxYear),
    m: safe.getMonth(),
  });
  const [picker, setPicker] = useState<"none" | "months" | "years">(value ? "none" : "years");

  function shift(delta: number) {
    setPicker("none");
    setView((v) => {
      const d = new Date(v.y, v.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  }

  const firstWeekday = new Date(view.y, view.m, 1).getDay();
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
  const atEnd = view.y === maxYear && view.m === 11;
  const atStart = view.y === MIN_YEAR && view.m === 0;

  const years: number[] = [];
  for (let y = maxYear; y >= MIN_YEAR; y--) years.push(y);

  return (
    <Sheet title="Date of birth" onClose={onClose}>
      <div className="-mx-4 px-3 pb-4 sm:-mx-5 sm:px-4">
        {/* Month & year — centered between plain chevrons */}
        <div className="flex items-center justify-center gap-2">
          <IconButton
            label="Previous month"
            disabled={atStart}
            onClick={() => shift(-1)}
            className="bg-surface-2 hover:bg-surface-3"
            icon={<ChevronLeft className="size-[18px]" strokeWidth={2.25} />}
          />
          <Chip
            active={picker === "months"}
            onClick={() => setPicker((p) => (p === "months" ? "none" : "months"))}
          >
            {months[view.m]}
          </Chip>
          <Chip
            active={picker === "years"}
            className="tabular-nums"
            onClick={() => setPicker((p) => (p === "years" ? "none" : "years"))}
          >
            {view.y}
          </Chip>
          <IconButton
            label="Next month"
            disabled={atEnd}
            onClick={() => shift(1)}
            className="bg-surface-2 hover:bg-surface-3"
            icon={<ChevronRight className="size-[18px]" strokeWidth={2.25} />}
          />
        </div>

        {picker === "none" ? (
          <div className="mt-4">
            {/* Weekday captions — Saturday in red */}
            <div className="grid grid-cols-7">
              {weekdays.map((w, i) => (
                <span
                  key={w}
                  className={cn(
                    "pb-1 text-center text-[11px] font-semibold",
                    i === SATURDAY_COL ? "text-danger-text" : "text-muted/70",
                  )}
                >
                  {w}
                </span>
              ))}
            </div>

            {/* Day cells — tap to pick and close */}
            <div className="grid grid-cols-7">
              {Array.from({ length: firstWeekday }, (_, i) => (
                <span key={`b${i}`} />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const day = i + 1;
                const iso = isoOf(view.y, view.m, day);
                const disabled = iso > maxIso || iso < `${MIN_YEAR}-01-01`;
                const selected = value === iso;
                const isToday = iso === todayIso;
                const isSaturday = new Date(view.y, view.m, day).getDay() === 6;
                return (
                  <span key={iso} className="flex justify-center">
                    <Chip
                      active={selected}
                      disabled={disabled}
                      onClick={() => onPick(iso)}
                      className="size-10 justify-center border-transparent"
                    >
                      <span
                        className={cn(
                          "text-[14.5px] tabular-nums",
                          !selected && isSaturday && "text-danger-text",
                          !selected && isToday && "font-bold text-accent-text",
                          disabled && "text-muted/25",
                          disabled && isSaturday && "text-danger/25",
                        )}
                      >
                        {day}
                      </span>
                    </Chip>
                  </span>
                );
              })}
            </div>
          </div>
        ) : picker === "months" ? (
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {months.map((m, i) => (
              <Chip
                key={m}
                active={i === view.m}
                className="border-transparent"
                onClick={() => {
                  setView((v) => ({ ...v, m: i }));
                  setPicker("none");
                }}
              >
                {m.slice(0, 3)}
              </Chip>
            ))}
          </div>
        ) : (
          <div className="mt-3 grid max-h-[300px] grid-cols-4 gap-1.5 overflow-y-auto pr-1">
            {years.map((y) => (
              <Chip
                key={y}
                active={y === view.y}
                className="border-transparent tabular-nums"
                onClick={() => {
                  setView((v) => ({ ...v, y: Math.min(y, maxYear) }));
                  setPicker(value ? "none" : "months");
                }}
              >
                {y}
              </Chip>
            ))}
          </div>
        )}

        {/* Clear — only when a date exists; picking a day already saves and closes */}
        {value && picker === "none" ? (
          <button
            type="button"
            onClick={onClear}
            className={cn(PILL_BASE, PILL_FILL.danger, "mt-1")}
          >
            Clear date
          </button>
        ) : null}
      </div>
    </Sheet>
  );
}

/* ── Image editor — drag to pan, slider to zoom, 90° rotation ──── */

function EditorSheet({
  src,
  kind,
  onCancel,
  onApply,
}: {
  src: string;
  kind: "photo" | "banner";
  onCancel: () => void;
  onApply: (dataUrl: string) => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [rot, setRot] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null);

  /* Keep the picture covering the frame — no empty corners ever.
     The <img> is object-cover in a full-size box, so the covered rect
     is simply the frame scaled by zoom (swapped when rotated 90°). */
  function coverBox(z: number, r: number) {
    const frame = frameRef.current;
    if (!frame) return null;
    const fw = frame.clientWidth;
    const fh = frame.clientHeight;
    if (!fw || !fh) return null;
    let W = fw * z;
    let H = fh * z;
    if (r % 180 !== 0) [W, H] = [H, W];
    return { fw, fh, W, H };
  }

  function clamp(p: { x: number; y: number }, z = zoom, r = rot) {
    const box = coverBox(z, r);
    if (!box) return { x: 0, y: 0 };
    const mx = Math.max(0, (box.W - box.fw) / 2);
    const my = Math.max(0, (box.H - box.fh) / 2);
    return { x: Math.max(-mx, Math.min(mx, p.x)), y: Math.max(-my, Math.min(my, p.y)) };
  }

  useEffect(() => {
    // After a rotate the box swaps — zoom in enough to re-cover, then re-clamp.
    setZoom((z) => {
      const box = coverBox(z, rot);
      if (!box) return z;
      const need = Math.max(box.fw / box.W, box.fh / box.H, 1);
      return Math.min(4, z * need);
    });
    setPan((p) => clamp(p));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rot]);

  useEffect(() => {
    setPan((p) => clamp(p));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom]);

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, ox: pan.x, oy: pan.y };
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    setPan(
      clamp({
        x: drag.current.ox + (e.clientX - drag.current.px),
        y: drag.current.oy + (e.clientY - drag.current.py),
      }),
    );
  }
  function onPointerUp() {
    drag.current = null;
  }

  function apply() {
    const frame = frameRef.current;
    const img = new window.Image();
    img.onload = () => {
      const out = kind === "photo" ? { w: 512, h: 512 } : { w: 1280, h: 448 };
      const c = document.createElement("canvas");
      c.width = out.w;
      c.height = out.h;
      const ctx = c.getContext("2d");
      if (!ctx || !frame) {
        onCancel();
        return;
      }
      const fw = frame.clientWidth || out.w;
      const fh = frame.clientHeight || out.h;
      const k = out.w / fw;
      const base = Math.max(fw / img.naturalWidth, fh / img.naturalHeight);
      const s = base * zoom * k;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, out.w, out.h);
      ctx.clip();
      ctx.translate(out.w / 2 + pan.x * k, out.h / 2 + pan.y * k);
      ctx.rotate((rot * Math.PI) / 180);
      ctx.drawImage(
        img,
        (-img.naturalWidth * s) / 2,
        (-img.naturalHeight * s) / 2,
        img.naturalWidth * s,
        img.naturalHeight * s,
      );
      ctx.restore();
      onApply(c.toDataURL("image/jpeg", 0.9));
    };
    img.onerror = () => onCancel();
    img.src = src;
  }

  return (
    <Sheet
      title={kind === "photo" ? "Adjust photo" : "Adjust banner"}
      description="Drag to move · slide to zoom · turn to straighten."
      onClose={onCancel}
      footer={
        <SheetActions
          cancelLabel="Cancel"
          onCancel={onCancel}
          confirmLabel="Apply"
          onConfirm={apply}
        />
      }
    >
      <div className="-mx-4 px-4 pt-1 pb-5 sm:-mx-5 sm:px-5">
        <div
          ref={frameRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={cn(
            "relative w-full touch-none overflow-hidden bg-surface-2 select-none",
            kind === "photo" ? "mx-auto max-w-[300px] aspect-square rounded-full" : "aspect-[40/14] rounded-2xl",
          )}
          style={{ cursor: drag.current ? "grabbing" : "grab" }}
        >
          <img
            src={src}
            alt=""
            draggable={false}
            className="pointer-events-none absolute inset-0 size-full object-cover"
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rot}deg)` }}
          />
        </div>

        {/* Zoom */}
        <div className="mt-5 flex items-center gap-3">
          <span className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-muted">
            Zoom
          </span>
          <input
            type="range"
            aria-label="Zoom"
            min={1}
            max={4}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="h-7 flex-1 cursor-pointer appearance-none accent-accent"
          />
        </div>

        {/* Rotation + reset */}
        <div className="mt-4 flex items-center gap-2">
          <IconButton
            label="Rotate left"
            onClick={() => setRot((r) => (r + 270) % 360)}
            className="bg-surface-2 hover:bg-surface-3"
            icon={<RotateCcw className="size-[18px]" />}
          />
          <IconButton
            label="Rotate right"
            onClick={() => setRot((r) => (r + 90) % 360)}
            className="bg-surface-2 hover:bg-surface-3"
            icon={<RotateCw className="size-[18px]" />}
          />
          <Button
            variant="secondary"
            size="sm"
            className="ml-auto"
            onClick={() => {
              setZoom(1);
              setRot(0);
              setPan({ x: 0, y: 0 });
            }}
          >
            Reset
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

/* ── Pieces — the inline form's own building blocks ═══════════════ */

/* One follower/following figure in the header: a big tabular number over a
   quiet caption, split from its neighbour by a hairline. Threads puts reach
   right under the handle, and it is what makes the card read as a profile. */
function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div className="px-6">
      <p className="text-[19px] leading-none font-bold tabular-nums">{n.toLocaleString()}</p>
      <p className="mt-1 text-[12px] font-medium tracking-wide text-muted uppercase">{label}</p>
    </div>
  );
}

/* A labelled field: the iOS caption above, the control below, and whatever
   note belongs to it underneath. Required fields show their need only after a
   save attempt — nothing shouts while you are still typing. */
function Field({
  label,
  required,
  showMissing,
  missingId,
  hint,
  hintBad,
  right,
  children,
}: {
  label: string;
  required?: boolean;
  showMissing?: boolean;
  missingId?: string;
  hint?: ReactNode;
  hintBad?: boolean;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="text-[11.5px] font-semibold tracking-[0.08em] text-muted uppercase">
          {label}
          {required ? <span className="text-danger"> *</span> : null}
        </span>
        {right}
      </span>
      {children}
      {showMissing ? (
        <p id={missingId} className="mt-1.5 text-[12.5px] font-medium text-danger-text">
          Needed before you can save
        </p>
      ) : null}
      {!showMissing && hint ? (
        <p className={cn("mt-1.5 text-[12.5px] font-medium", hintBad ? "text-danger-text" : "text-muted")}>
          {hint}
        </p>
      ) : null}
    </label>
  );
}

/* A picker reads as a field: same plate, height and focus ring as a typed one,
   so a form made of inputs and pickers looks like it came from one app. */
function PickerField({
  value,
  placeholder,
  invalid,
  onOpen,
}: {
  value: string;
  placeholder: string;
  invalid?: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="listbox"
      className={cn(
        "flex h-12 w-full items-center gap-3 rounded-lg border bg-field px-4 text-left",
        "transition-[border-color,box-shadow,background-color] duration-150",
        "hover:border-border-strong hover:bg-field-hover focus-visible:border-ig-hover",
        "focus-visible:shadow-[0_0_0_3px_var(--accent-soft-ring)] focus-visible:outline-none",
        invalid ? "border-danger/70 hover:border-danger" : "border-border",
      )}
    >
      <span className={cn("min-w-0 flex-1 truncate text-[16px]", value ? "text-fg" : "text-placeholder")}>
        {value || placeholder}
      </span>
      <ChevronDown className="size-[18px] shrink-0 text-muted" strokeWidth={2} />
    </button>
  );
}
