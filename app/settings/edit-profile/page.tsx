"use client";
import { SfCamera, SfCheckmark, SfChevronDown, SfPencil, SfPhotoBadgePlus } from '@tirbeo/design-tokens';

import type { ChangeEvent, FormEvent, KeyboardEvent as ReactKeyboardEvent } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Button,
  Field,
  Input,
  Textarea,
} from "@/components/ig-ui";
import {
  PageSkeleton,
  SettingsPage,
} from "@/components/settings-shell";
import { RandomAvatar } from "@/components/random-avatar";
import { AvatarEditor } from "@/components/avatar-editor";
import { BannerEditor } from "@/components/banner-editor";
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
const BIO_MAX = 2000;

const REQUIRED = ["name", "username", "dob", "gender"] as const;
type ReqKey = (typeof REQUIRED)[number];

const REQ_LABELS: Record<ReqKey, string> = {
  name: "Full name",
  username: "Username",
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

/** Inline dropdown used by date of birth and gender: the same 48px hairline
    plate as the accounts picker, a menu pinned to the trigger, and a tick on
    the current choice. The menu opens below, flips above when there is no
    room, stays inside the screen edges, and follows the page while scrolling. */
function Dropdown({
  label,
  placeholder,
  options,
  value,
  align = "left",
  abbreviate,
  full,
  invalid,
  onSelect,
}: {
  label: string;
  placeholder: string;
  options: { value: string; label: string }[];
  value: string;
  align?: "left" | "center" | "right";
  /** Month style: show the short name. */
  abbreviate?: boolean;
  /** The list takes the trigger's full width. */
  full?: boolean;
  invalid?: boolean;
  onSelect: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [float, setFloat] = useState<"down" | "up" | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);

  const close = (refocus = true) => {
    setOpen(false);
    setFloat(null);
    if (refocus) requestAnimationFrame(() => triggerRef.current?.focus());
  };

  /* Keep the menu under its trigger, inside the viewport, and flip it up
     when the space below is too small. */
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const list = listRef.current;
      const gap = 8;
      const edge = 8;
      /* The list is wider than a small field (200px for the date cells) and
         a touch narrower than the wide gender field (at most 260px). It sits
         centred under its field and stays inside the screen edges. */
      const menuWidth = Math.min(
        window.innerWidth - edge * 2,
        full ? Math.min(rect.width, 260) : 200,
      );
      if (list) list.style.width = `${menuWidth}px`;
      const menuHeight = list?.offsetHeight || Math.min(options.length * 44 + 12, 264);
      const below = window.innerHeight - rect.bottom - gap - edge;
      const above = rect.top - gap - edge;
      const up = below < Math.min(menuHeight, 220) && above > below;
      const maxHeight = Math.max(132, Math.min(264, up ? above : below));
      const centered = rect.left + rect.width / 2 - menuWidth / 2;
      const left = Math.max(edge, Math.min(centered, window.innerWidth - menuWidth - edge));
      if (list) {
        list.style.top = up ? `${rect.top - gap - Math.min(menuHeight, maxHeight)}px` : `${rect.bottom + gap}px`;
        list.style.left = `${left}px`;
        list.style.maxHeight = `${maxHeight}px`;
        list.style.minWidth = "0";
      }
      if (float !== (up ? "up" : "down")) setFloat(up ? "up" : "down");
    };
    place();
    /* Any page scroll dismisses the menu; scrolling inside the list itself
       does not. */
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
  }, [open, full, align, options.length, float]);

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
      const list = listRef.current;
      if (!list) return;
      const active = list.querySelector('[aria-selected="true"]') as HTMLElement | null;
      if (!active) return;
      /* Scroll only the list itself, and focus without moving the page. */
      const top = active.offsetTop - list.clientHeight / 2 + active.clientHeight / 2;
      list.scrollTop = Math.max(0, top);
      active.focus({ preventScroll: true });
    });
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const current = options.find((o) => o.value === value);

  const move = (e: ReactKeyboardEvent<HTMLUListElement>) => {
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
  };

  return (
    <div className="relative w-full" ref={rootRef}>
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
          "flex w-full items-center justify-between gap-2 rounded-xl border bg-transparent text-left outline-none transition-colors hover:border-border-strong focus:border-border-strong " +
          "h-14 px-3.5 text-callout " +
          (invalid ? "border-danger " : "border-border ") +
          (current ? "text-fg" : "text-text-3")
        }
      >
        <span className="min-w-0 truncate">
          {current ? (abbreviate ? current.label.slice(0, 3) : current.label) : placeholder}
        </span>
        <SfChevronDown
          className={
            "pointer-events-none shrink-0 text-text-3 transition-transform " +
            (full ? "size-[18px] " : "size-4 ") +
            (open ? "rotate-180 text-fg" : "")
          }
        />
      </button>
      {open ? (
        <ul
          data-float={float ?? undefined}
          style={float ? undefined : { visibility: "hidden" }}
          className="fixed z-50 overflow-y-auto rounded-2xl border border-border bg-card p-1.5 shadow-[var(--shadow-pop)]"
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
                  className={
                    "flex min-h-11 w-full items-center justify-between gap-3 rounded-[12px] px-3 py-2.5 text-left text-subhead outline-none transition-colors hover:bg-hover focus-visible:bg-hover active:bg-field-focus " +
                    (selected ? "font-semibold text-fg" : "font-normal text-text-2")
                  }
                  onClick={() => {
                    onSelect(o.value);
                    close(true);
                  }}
                >
                  <span className="min-w-0 truncate">{o.label}</span>
                  {selected ? <SfCheckmark className="size-[18px] shrink-0 text-accent-text" /> : null}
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
      className="grid grid-cols-[1.2fr_1fr_1.1fr] gap-3"
    >
      <Dropdown
        label="Birth month"
        placeholder="Month"
        options={MONTHS.map((m, i) => ({ value: String(i), label: m }))}
        value={parts.month}
        abbreviate
        invalid={invalid}
        onSelect={(v) => update({ ...parts, month: v })}
      />
      <Dropdown
        label="Birth day"
        placeholder="Day"
        options={dayOptions}
        value={parts.day}
        align="center"
        invalid={invalid}
        onSelect={(v) => update({ ...parts, day: v })}
      />
      <Dropdown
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
  const [pending, setPending] = useState<{ kind: "photo" | "banner"; src: string } | null>(null);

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

  /* Bio grows with its paragraphs up to 240px, then scrolls. */
  useEffect(() => {
    const el = bioRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(132, Math.min(el.scrollHeight, 240))}px`;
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
    reader.onload = () => setPending({ kind: key, src: String(reader.result) });
    reader.readAsDataURL(file);
  }

  const err = (k: ReqKey) => (attempted && missing.includes(k) ? "Needed before you can save" : null);

  if (!loaded) return <PageSkeleton title="Edit profile" sections={2} />;

  const usernameError =
    err("username") ?? (usernameBad ? USERNAME_NOTES[usernameStatus] : undefined);
  const usernameHint = usernameError
    ? undefined
    : usernameStatus === "available"
      ? <span className="tb-hint-ok">{USERNAME_NOTES.available}</span>
      : usernameStatus !== "idle"
        ? USERNAME_NOTES[usernameStatus]
        : "3–30 characters: letters, numbers, hyphens or underscores.";

  const req = <span className="text-danger">*</span>;

  return (
    <SettingsPage title="Edit profile" wide>
      <form onSubmit={(e) => void save(e)} noValidate className="ep-form border-0 bg-transparent">
        {/* Wide banner hero */}
        <section className="relative border-0 bg-transparent">
          <button
            type="button"
            onClick={() => bannerRef.current?.click()}
            aria-label="Change banner"
            className="ep-banner-plate relative block h-52 w-full cursor-pointer overflow-hidden rounded-2xl border transition-opacity hover:opacity-95 sm:h-64"
          >
            {draft.banner ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={draft.banner} alt="" className="size-full object-cover" />
                <span className="absolute right-4 bottom-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/60 px-3.5 py-2 text-footnote font-semibold text-white backdrop-blur-md">
                  <SfPhotoBadgePlus className="size-4" />
                  Change banner
                </span>
              </>
            ) : (
              <span className="flex size-full items-center justify-center px-4 text-center">
                <span className="ep-banner-text text-body font-semibold tracking-[-0.01em]">
                  Add a banner
                </span>
              </span>
            )}
          </button>

          <div className="relative -mt-16 flex flex-col gap-4 px-2 sm:flex-row sm:items-end sm:gap-6 sm:px-6">
            <button
              type="button"
              onClick={() => photoRef.current?.click()}
              aria-label="Change profile photo"
              className="group relative size-32 shrink-0 cursor-pointer overflow-hidden rounded-full bg-surface-2 ring-4 ring-bg transition-transform active:scale-95 sm:size-40"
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
              <span className="pointer-events-none absolute top-1 right-1 grid size-9 place-items-center rounded-full border border-border bg-card text-fg shadow-[var(--shadow-ambient)] ring-2 ring-bg transition-transform group-hover:scale-105">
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
                className="h-14"
              >
                Photo
              </Button>
              <Button
                type="button"
                variant="secondary"
                icon={<SfPhotoBadgePlus className="size-4" />}
                onClick={() => bannerRef.current?.click()}
                className="h-14"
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
          <p className="mt-1.5 max-w-[62ch] text-callout leading-[1.5] text-text-3">
            Changes here show on your public profile.
          </p>
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-2 [&>*]:min-w-0">
          <div className="sm:col-span-2">
            <Field padded={false} label={<>Full name {req}</>} error={err("name") || undefined}>
              <Input
                value={draft.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="Your name"
                autoComplete="name"
                invalid={!!err("name")}
              />
            </Field>
          </div>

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

          <div className="min-w-0">
            <div className="tb-label-row">
              <span className="tb-label">Gender {req}</span>
            </div>
            <Dropdown
              label="Gender"
              placeholder="Select gender"
              options={GENDERS.map((g) => ({ value: g, label: g }))}
              value={draft.gender}
              full
              invalid={!!err("gender")}
              onSelect={(v) => set("gender", v)}
            />
            {err("gender") ? (
              <p role="alert" className="tb-hint tb-error">
                {err("gender")}
              </p>
            ) : (
              <p className="tb-hint">This won't be part of your public profile.</p>
            )}
          </div>

          <div className="sm:col-span-2">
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

          <div className="sm:col-span-2">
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
                rows={4}
                placeholder="Who you are, in your own words. Line breaks are kept."
                onChange={(e) => set("bio", e.target.value)}
                className="min-h-[132px] px-3.5 py-3.5"
              />
            </Field>
          </div>
        </div>

        <div className="mt-10 border-t border-divider pt-7">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={saving}
            disabled={saving}
            className="mt-6 h-14 w-full text-headline"
          >
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>

        {pending?.kind === "photo" ? (
          <AvatarEditor
            src={pending.src}
            onCancel={() => setPending(null)}
            onApply={(url) => {
              set("photo", url);
              setBrokenPhoto(null);
              setPending(null);
            }}
          />
        ) : null}
        {pending?.kind === "banner" ? (
          <BannerEditor
            src={pending.src}
            onCancel={() => setPending(null)}
            onApply={(url) => {
              set("banner", url);
              setPending(null);
            }}
          />
        ) : null}

        {/* Hidden file inputs — the buttons above open them */}
        <input
          ref={photoRef}
          type="file"
          accept="image/*"
          aria-label="Choose a new profile photo"
          className="hidden"
          onChange={(e) => pickImage("photo", e)}
        />
        <input
          ref={bannerRef}
          type="file"
          accept="image/*"
          aria-label="Choose a new banner image"
          className="hidden"
          onChange={(e) => pickImage("banner", e)}
        />
      </form>
    </SettingsPage>
  );
}
