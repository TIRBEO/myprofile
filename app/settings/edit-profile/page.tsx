"use client";
import { SfCamera, SfCheckmark, SfChevronDown, SfPencil, SfPhoto, SfPhotoBadgePlus } from '@tirbeo/design-tokens';

import type { ChangeEvent, FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import {
  Button,
  Field,
  Input,
  Select,
  Textarea,
} from "@/components/ig-ui";
import {
  PageSkeleton,
  SettingsPage,
} from "@/components/settings-shell";
import { RandomAvatar } from "@/components/random-avatar";
import {
  DEFAULT_PROFILE,
  displayName,
  persistProfile,
  readProfile,
  slugOf,
  syncProfile,
  type Profile,
} from "@/lib/profile";
import { checkUsername, type UsernameStatus } from "@/lib/api-client";
import { useToast } from "@/lib/use-toast";
import { haptic } from "@/lib/haptics";
import { trackError, trackEvent } from "@/lib/telemetry";
import { usePageRefresh } from "@/lib/page-refresh";

/* ═══════════════════════════════════════════════════════════════════
   Edit profile — inline Instagram-style form.

   Every field is an input on the page itself. There is no edit popup
   and no read-only preview: the profile card at the top shows the
   photo and banner, and Save writes all changes at once.
   ═══════════════════════════════════════════════════════════════════ */

const PHOTO_LIMIT = 5 * 1024 * 1024;

/* Mirrors apps/accounts/src/lib/profile-fields.ts — kept identical by hand;
   apps/api/tests/work-fields.test.ts fails if the arrays drift. */
const GENDERS = ["Female", "Male", "Non-binary", "Prefer not to say"];
const PRONOUNS = ["Prefer not to say", "He/him", "She/her", "They/them"];
const BIO_MAX = 2000;

const REQUIRED = ["name", "username", "pronouns", "dob", "gender"] as const;
type ReqKey = (typeof REQUIRED)[number];

const REQ_LABELS: Record<ReqKey, string> = {
  name: "Full name",
  username: "Username",
  pronouns: "Pronouns",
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

const EMPTY = {
  name: "",
  username: "",
  pronouns: "",
  location: "",
  dob: "",
  gender: "",
  bio: "",
  website: "",
  photo: "",
  banner: "",
};

function draftOf(p: Profile): typeof EMPTY {
  return {
    name: p.name ?? "",
    username: p.username ?? "",
    pronouns: p.pronouns ?? "",
    location: p.location ?? "",
    dob: p.dob ?? "",
    gender: p.gender ?? "",
    bio: p.bio ?? "",
    website: p.website ?? "",
    photo: p.photo ?? "",
    banner: p.banner ?? "",
  };
}

function hasEdits(draft: typeof EMPTY, form: Profile): boolean {
  const saved = draftOf(form);
  return (Object.keys(EMPTY) as (keyof typeof EMPTY)[]).some((k) => draft[k] !== saved[k]);
}

const maxDob = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 13);
  return d.toISOString().slice(0, 10);
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 88 }, (_, i) => String(CURRENT_YEAR - 13 - i));

type DobParts = { year: string; month: string; day: string };

function parseDob(value: string): DobParts {
  const p = value ? value.split("-") : [];
  const year = p[0] && p[0] !== "0000" ? p[0] : "";
  const m = p[1] ? Number(p[1]) : 0;
  const month = p[1] ? String(Math.max(0, Math.min(11, m - 1))) : "";
  const day = p[2] ? p[2].replace(/^0+(?=\d)/, "") : "";
  return { year, month, day };
}

function formatDob({ year, month, day }: DobParts): string {
  if (!year || month === "" || !day) return "";
  return `${year}-${String(Number(month) + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function daysFor(month: string, year: string): number {
  if (month === "") return 31;
  const m = Number(month);
  if (m === 1) return year ? new Date(Number(year), 2, 0).getDate() : 29;
  return new Date(2000, m + 1, 0).getDate();
}

/** The accounts app's three-part date dropdown: flush menu, ticking the choice. */
function DobDropdown({
  label,
  placeholder,
  options,
  value,
  align = "left",
  invalid,
  onSelect,
}: {
  label: string;
  placeholder: string;
  options: { value: string; label: string }[];
  value: string;
  align?: "left" | "right";
  invalid?: boolean;
  onSelect: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) requestAnimationFrame(() => triggerRef.current?.focus());
  };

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
      const active = listRef.current?.querySelector('[aria-selected="true"]') as HTMLElement | null;
      active?.scrollIntoView({ block: "center" });
      active?.focus();
    });
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const current = options.find((o) => o.value === value);

  return (
    <div className="relative h-full" ref={rootRef}>
      <button
        type="button"
        ref={triggerRef}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        onClick={() => (open ? close(true) : setOpen(true))}
        onKeyDown={(e) => {
          if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={
          "flex h-12 w-full items-center justify-between gap-2 rounded-xl border bg-transparent px-3.5 text-left text-subhead outline-none transition-colors hover:border-border-strong focus:border-border-strong " +
          (invalid ? "border-danger " : "border-border ") +
          (current ? "text-fg" : "text-text-3")
        }
      >
        <span className="min-w-0 truncate">
          {current ? (label === "Birth month" ? current.label.slice(0, 3) : current.label) : placeholder}
        </span>
        <SfChevronDown
          className={"pointer-events-none size-4 shrink-0 text-text-3 transition-transform " + (open ? "rotate-180 text-fg" : "")}
        />
      </button>
      {open ? (
        <ul
          className={
            "absolute top-[calc(100%+8px)] z-30 max-h-[264px] min-w-[168px] overflow-y-auto rounded-xl border border-border bg-card p-1.5 shadow-[var(--shadow-pop)] " +
            (align === "right" ? "right-0 left-auto" : "left-0")
          }
          role="listbox"
          aria-label={label}
          ref={listRef}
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
                  className={
                    "flex min-h-11 w-full items-center justify-between gap-3 rounded-[12px] px-3 py-2.5 text-left text-subhead outline-none transition-colors hover:bg-hover focus-visible:bg-hover active:bg-field-focus " +
                    (selected ? "font-semibold text-fg" : "font-normal text-text-2")
                  }
                  onClick={() => {
                    onSelect(o.value);
                    close(true);
                  }}
                >
                  <span>{o.label}</span>
                  {selected ? <SfCheckmark className="size-[18px] shrink-0 text-fg" /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function DobPicker({
  value,
  onChange,
  invalid,
  id,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
}: {
  value: string;
  onChange: (next: string) => void;
  invalid?: boolean;
  id?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
}) {
  const [parts, setParts] = useState<DobParts>(() => parseDob(value));

  useEffect(() => {
    if (!value) return;
    setParts(parseDob(value));
  }, [value]);

  const update = (next: DobParts) => {
    if (next.day && Number(next.day) > daysFor(next.month, next.year)) {
      next = { ...next, day: String(daysFor(next.month, next.year)) };
    }
    setParts(next);
    onChange(formatDob(next));
  };

  const dayOptions = Array.from({ length: daysFor(parts.month, parts.year) }, (_, i) => ({
    value: String(i + 1),
    label: String(i + 1),
  }));

  return (
    <div
      id={id}
      role="group"
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      className="grid grid-cols-3 gap-2.5 sm:gap-3.5"
    >
      <DobDropdown
        label="Birth month"
        placeholder="Month"
        options={MONTHS.map((m, i) => ({ value: String(i), label: m }))}
        value={parts.month}
        invalid={invalid}
        onSelect={(v) => update({ ...parts, month: v })}
      />
      <DobDropdown
        label="Birth day"
        placeholder="Day"
        options={dayOptions}
        value={parts.day}
        invalid={invalid}
        onSelect={(v) => update({ ...parts, day: v })}
      />
      <DobDropdown
        label="Birth year"
        placeholder="Year"
        options={YEARS.map((y) => ({ value: y, label: y }))}
        value={parts.year}
        align="right"
        invalid={invalid}
        onSelect={(v) => update({ ...parts, year: v })}
      />
    </div>
  );
}

export default function EditProfilePage() {
  const [form, setForm] = useState<Profile>(DEFAULT_PROFILE);
  const [baseline, setBaseline] = useState<Profile>(DEFAULT_PROFILE);
  const [draft, setDraft] = useState<typeof EMPTY>(EMPTY);
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [brokenPhoto, setBrokenPhoto] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<UsernameCheck>("idle");

  const toast = useToast();
  const photoRef = useRef<HTMLInputElement>(null);
  const bannerRef = useRef<HTMLInputElement>(null);
  const bioRef = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef(form);
  formRef.current = form;

  /* Only a changed username needs asking about. Debounced so a fast typist
     pays one check, not ten. */
  useEffect(() => {
    const wanted = slugOf(draft.username);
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

  /* Bio grows with its paragraphs up to 300px, then scrolls. */
  useEffect(() => {
    const el = bioRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 300)}px`;
  }, [draft.bio, loaded]);

  /* The server is the store; the cache paints first. A sync never overwrites
     an edit the person has already started. */
  useEffect(() => {
    let alive = true;
    syncProfile().then((merged) => {
      if (!alive) return;
      setLoaded(true);
      if (!merged) return;
      setForm(merged);
      setBaseline(merged);
      setDraft((current) => (hasEdits(current, formRef.current) ? current : draftOf(merged)));
    });
    const cached = readProfile();
    if (cached.name || cached.username || cached.photo) {
      setForm(cached);
      setBaseline(cached);
      setDraft((current) => (hasEdits(current, formRef.current) ? current : draftOf(cached)));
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
      setForm(merged);
      setBaseline(merged);
      setDraft(draftOf(merged));
      setAttempted(false);
    });
  };

  usePageRefresh(load);

  const missing = REQUIRED.filter((k) => {
    const v = draft[k] ?? "";
    return k === "username" ? !slugOf(v) : !v.trim();
  });

  const usernameBad =
    usernameStatus === "taken" || usernameStatus === "reserved" || usernameStatus === "invalid";

  const username = slugOf(draft.username) || slugOf(form.username) || "username";

  function set<K extends keyof typeof EMPTY>(key: K, value: (typeof EMPTY)[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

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
    setDraft(draftOf(result.outcome.profile));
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

  async function save(e?: FormEvent) {
    e?.preventDefault();
    setAttempted(true);
    if (missing.length) {
      haptic("error");
      toast.error(`Still needed: ${missing.map((k) => REQ_LABELS[k]).join(", ")}`);
      return;
    }
    if (usernameBad || usernameStatus === "checking") {
      haptic("error");
      toast.error(
        usernameStatus === "checking"
          ? "Hold on — that username is still being checked."
          : (USERNAME_NOTES[usernameStatus] ?? "That username can't be used."),
      );
      return;
    }
    await commit({
      ...form,
      name: draft.name.trim(),
      username: slugOf(draft.username),
      pronouns: draft.pronouns.trim(),
      location: draft.location.trim(),
      dob: draft.dob,
      gender: draft.gender.trim(),
      bio: (draft.bio ?? "").trim(),
      website: draft.website.trim(),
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
    reader.onload = () => set(key, String(reader.result));
    reader.readAsDataURL(file);
  }

  const err = (k: ReqKey) => (attempted && missing.includes(k) ? "Needed before you can save" : null);

  if (!loaded) return <PageSkeleton title="Edit profile" sections={2} />;

  const usernameError =
    err("username") ?? (usernameBad ? USERNAME_NOTES[usernameStatus] : undefined);
  const usernameHint = usernameError
    ? undefined
    : usernameStatus !== "idle"
      ? USERNAME_NOTES[usernameStatus]
      : "3–30 characters: letters, numbers, hyphens or underscores.";

  const req = <span className="text-danger">*</span>;

  return (
    <SettingsPage title="Edit profile" wide>
      <form onSubmit={(e) => void save(e)} noValidate className="border-0 bg-transparent">
        {/* Wide banner hero for desktop */}
        <section className="relative border-0 bg-transparent">
          <button
            type="button"
            onClick={() => bannerRef.current?.click()}
            aria-label="Change banner"
            className="relative block h-64 w-full cursor-pointer overflow-hidden rounded-3xl bg-surface-2 transition-opacity hover:opacity-95"
          >
            {draft.banner ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={draft.banner} alt="" className="size-full object-cover" />
                <span className="absolute right-5 bottom-5 inline-flex items-center gap-2 rounded-full bg-black/55 px-4 py-2 text-subhead font-medium text-white backdrop-blur-sm">
                  <SfPhotoBadgePlus className="size-4" />
                  Change banner
                </span>
              </>
            ) : (
              <span className="flex size-full flex-col items-center justify-center gap-3 text-footnote font-medium text-muted">
                <span className="grid size-14 place-items-center rounded-full bg-fill">
                  <SfPhotoBadgePlus className="size-6" />
                </span>
                <span className="text-subhead">Add a banner</span>
              </span>
            )}
          </button>

          <div className="relative -mt-16 flex flex-col gap-4 px-2 sm:flex-row sm:items-end sm:gap-6 sm:px-6">
            <button
              type="button"
              onClick={() => photoRef.current?.click()}
              aria-label="Change profile photo"
              className="relative size-32 shrink-0 cursor-pointer overflow-hidden rounded-full bg-surface-2 ring-4 ring-bg transition-transform active:scale-95 sm:size-40"
            >
              {draft.photo && brokenPhoto !== draft.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={draft.photo}
                  alt=""
                  className="size-full rounded-full object-cover"
                  onError={() => setBrokenPhoto(draft.photo || null)}
                />
              ) : (
                <RandomAvatar seed={username} className="size-full" />
              )}
              <span className="pointer-events-none absolute right-1.5 bottom-1.5 grid size-9 place-items-center rounded-full bg-surface-2 text-fg">
                <SfPencil className="size-4" />
              </span>
            </button>

            <div className="min-w-0 flex-1 pb-1">
              <p className="truncate text-title1 font-semibold tracking-[-0.02em] text-fg">
                {displayName(form) || "Your name"}
              </p>
              <p className="mt-1 truncate text-body text-muted">@{username}</p>
            </div>

            <div className="flex shrink-0 gap-3 pb-1">
              <Button
                type="button"
                variant="secondary"
                icon={<SfCamera className="size-4" />}
                onClick={() => photoRef.current?.click()}
              >
                Photo
              </Button>
              <Button
                type="button"
                variant="secondary"
                icon={<SfPhotoBadgePlus className="size-4" />}
                onClick={() => bannerRef.current?.click()}
              >
                Banner
              </Button>
            </div>
          </div>
        </section>

        <div className="mt-12">
          <h2 className="text-title1 font-semibold tracking-[-0.02em] text-fg">
            Profile details
          </h2>
          <p className="mt-1.5 text-subhead leading-[1.5] text-muted">
            Changes here show on your public profile.
          </p>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Field padded={false} label={<>Full name {req}</>} error={err("name") || undefined}>
            <Input
              value={draft.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Your name"
              autoComplete="name"
              invalid={!!err("name")}
            />
          </Field>

          <Field
            padded={false}
            label={<>Username {req}</>}
            error={usernameError}
            hint={usernameHint}
          >
            <Input
              value={draft.username}
              onChange={(e) => set("username", slugOf(e.target.value))}
              placeholder="username"
              autoComplete="username"
              spellCheck={false}
              invalid={usernameBad || !!err("username")}
            />
          </Field>

          <Field
            padded={false}
            label={<>Pronouns {req}</>}
            error={err("pronouns") || undefined}
          >
            <Select
              options={["Select pronouns", ...PRONOUNS]}
              value={draft.pronouns || "Select pronouns"}
              onChange={(e) =>
                set("pronouns", e.target.value === "Select pronouns" ? "" : e.target.value)
              }
              className={err("pronouns") ? "!border-danger" : undefined}
            />
          </Field>

          <Field
            padded={false}
            label={<>Gender {req}</>}
            error={err("gender") || undefined}
            hint={!err("gender") ? "This won't be part of your public profile." : undefined}
          >
            <Select
              options={["Select gender", ...GENDERS]}
              value={draft.gender || "Select gender"}
              onChange={(e) =>
                set("gender", e.target.value === "Select gender" ? "" : e.target.value)
              }
              className={err("gender") ? "!border-danger" : undefined}
            />
          </Field>

          <div className="lg:col-span-2">
            <span className="tb-label">Date of birth {req}</span>
            <DobPicker
              value={draft.dob}
              onChange={(v) => set("dob", v)}
              invalid={!!err("dob")}
            />
            {err("dob") ? (
              <p role="alert" className="tb-hint tb-error">
                {err("dob")}
              </p>
            ) : (
              <p className="tb-hint">This won't be part of your public profile.</p>
            )}
          </div>

          <div className="lg:col-span-2">
            <Field
              padded={false}
              label="Bio"
              action={
                <span className="text-caption1 tabular-nums text-muted">
                  {draft.bio.length}/{BIO_MAX}
                </span>
              }
            >
              <Textarea
                aria-label="Bio"
                ref={bioRef}
                value={draft.bio}
                maxLength={BIO_MAX}
                rows={5}
                placeholder="Who you are, in your own words. Line breaks are kept."
                onChange={(e) => set("bio", e.target.value)}
                className="min-h-[200px]"
              />
            </Field>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-[62ch] text-footnote leading-[1.6] text-muted">
            Your name, username, photo, bio and profile details are visible to everyone on Tirbeo.
          </p>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={saving}
            disabled={saving}
            className="h-14 w-full text-headline sm:w-auto sm:min-w-[260px]"
          >
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>

        {/* Off-screen file inputs */}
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
      </form>
    </SettingsPage>
  );
}
