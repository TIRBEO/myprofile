"use client";

import type { ChangeEvent, FormEvent, KeyboardEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { Button, Input } from "@/components/ig-ui";
import { Lock } from "@tirbeo/design-tokens";
import { Helper, PageSkeleton, SettingsPage } from "@/components/settings-shell";
import { useToast } from "@/lib/use-toast";
import { haptic } from "@/lib/haptics";
import {
  DEFAULT_PROFILE,
  PROFILE_SYNCED_EVENT,
  persistProfile,
  readProfile,
  sharedSyncForDetails,
  syncProfile,
  type Profile,
} from "@/lib/profile";
import { usePageRefresh } from "@/lib/page-refresh";

/* ═══════════════════════════════════════════════════════════════════
   Personal details.

   The same inline form as Edit profile: every value is an input on the
   page itself, nothing opens a popup, and one big Save changes button
   writes all edits at once. Email is read-only — it is what the account
   was created with. Skills are pills you tap to remove, with an inline
   box to add another.

   The store is the server: the local copy is only the cache that paints
   first. A field the account refuses keeps its reason under the input
   that caused it.
   ═══════════════════════════════════════════════════════════════════ */

const MAX_SKILLS = 8;

type JobKey = "role" | "company" | "place" | "start";

type Details = {
  email: string;
  phone: string;
  website: string;
  job: Record<JobKey, string>;
  skills: string[];
};

const EMPTY: Details = {
  email: "",
  phone: "",
  website: "",
  job: { role: "", company: "", place: "", start: "" },
  skills: [],
};

/** The Work answers, in the words the signup wizard uses too.
    `apps/accounts/src/lib/profile-fields.ts` mirrors these four label/placeholder
    pairs byte-for-byte — there is no package both apps import, so the two lists
    are kept identical by hand and `apps/api/tests/work-fields.test.ts` fails if
    they ever drift. The answers land on the account row's
    `jobRole`/`jobCompany`/`jobPlace`/`jobStarted` columns, which is also where
    signup writes them. */
const JOB_FIELDS: Record<JobKey, { label: string; placeholder: string }> = {
  role: { label: "Job title", placeholder: "Product engineer" },
  company: { label: "Company", placeholder: "Tirbeo" },
  place: { label: "Work location", placeholder: "Kathmandu, Nepal" },
  start: { label: "Started in", placeholder: "2022" },
};

const JOB_KEYS = Object.keys(JOB_FIELDS) as JobKey[];

/** Which saved-field name each input's refusal comes back under. The
    account names a field for its column (`jobRole`, `jobStartedOn`), and
    the note has to land on the input that caused it. */
const JOB_ERROR_KEY: Record<JobKey, string> = {
  role: "jobRole",
  company: "jobCompany",
  place: "jobPlace",
  start: "jobStartedOn",
};

/** Words for a field the account says it has nowhere to put. */
const FIELD_WORDS: Record<string, string> = {
  jobPlace: "work location",
  jobStartedOn: "started-in year",
  skills: "skills",
  followers: "followers",
  following: "following",
};

function detailsOf(profile: Profile): Details {
  return {
    email: profile.email ?? "",
    phone: profile.phone ?? "",
    website: profile.website ?? "",
    job: {
      role: profile.jobRole ?? "",
      company: profile.jobCompany ?? "",
      // All four are real columns on the account row (`job_role`, `job_company`,
      // `job_place`, `job_started`), so what signup asked for shows up here.
      place: profile.jobPlace ?? "",
      start: profile.jobStartedOn ?? "",
    },
    skills: profile.skills ?? [],
  };
}

export default function PersonalDetailsPage() {
  const [form, setForm] = useState<Details>(EMPTY);
  const [skillDraft, setSkillDraft] = useState("");
  const [saving, setSaving] = useState(false);
  /** Why the account refused the last save, keyed by saved-field name — the
      note is printed under the input that caused it, not as one toast. */
  const [errors, setErrors] = useState<Record<string, string>>({});
  const toast = useToast();
  /** False while neither the cache nor the account has produced a profile. */
  const [loaded, setLoaded] = useState(false);
  /** The last synced server copy — a save only sends what moved since it. */
  const baselineRef = useRef<Profile>(DEFAULT_PROFILE);

  /* Paint the cache first, then reconcile with the server once. The shared
     sync means a page that also mounts useProfile() costs no extra fetch.
     With no local copy, an all-blank form is not the account's answer, so
     the page keeps its skeleton until the sync settles. */
  useEffect(() => {
    let alive = true;
    const paint = (profile: Profile) => {
      if (!alive) return;
      baselineRef.current = profile;
      setForm(detailsOf(profile));
      setLoaded(true);
    };
    const cached = readProfile();
    if (cached.name || cached.email || cached.website || cached.jobRole) paint(cached);
    void sharedSyncForDetails().then((merged) => {
      if (!alive) return;
      if (merged) paint(readProfile());
      else setLoaded(true);
    });
    const onSynced = () => paint(readProfile());
    window.addEventListener(PROFILE_SYNCED_EVENT, onSynced);
    return () => {
      alive = false;
      window.removeEventListener(PROFILE_SYNCED_EVENT, onSynced);
    };
  }, []);

  usePageRefresh(() => {
    void syncProfile().then((merged) => {
      if (!merged) return;
      baselineRef.current = merged;
      setForm(detailsOf(merged));
      setLoaded(true);
    });
  });

  /** Saves the whole Details shape: the job answers, the website and the skills
      through the profile endpoint, the number through the endpoint that owns
      its column. Resolves true only when every part the person changed was
      taken. */
  async function commit(next: Details): Promise<boolean> {
    const merged: Profile = {
      ...baselineRef.current,
      // The login address is not editable here, so it is carried, not sent.
      email: baselineRef.current.email,
      phone: next.phone,
      website: next.website,
      jobRole: next.job.role,
      jobCompany: next.job.company,
      jobPlace: next.job.place,
      jobStartedOn: next.job.start,
      skills: next.skills,
    };
    setForm(next);
    setSaving(true);
    const result = await persistProfile(baselineRef.current, merged);
    setSaving(false);
    if (!result.ok) {
      haptic("error");
      setErrors(result.errors ?? {});
      if (result.errors) {
        toast.error(Object.values(result.errors)[0] ?? "Some fields need attention");
      } else {
        /* The account's own sentence — "Invalid phone number format", "that
           username is taken" — is the thing that tells a person what to do
           next, so it is shown rather than a generic failure. */
        toast.error(result.message ?? "The change could not be saved.");
      }
      /* The cache has gone back to the account's answer, so the page shows it:
         a skill the account refused must not sit in the cloud as though it
         saved. */
      setForm(detailsOf(readProfile()));
      return false;
    }
    setErrors({});
    /* The account's answer becomes the baseline for the next diff, so a second
       save compares against what is stored, not against what this device
       hoped. */
    baselineRef.current = result.outcome.profile;
    const held = result.outcome.unsupported.map((field) => FIELD_WORDS[field] ?? field);
    if (held.length > 0) {
      toast.error(`Saved — kept on this device only: ${held.join(", ")}`);
    } else {
      toast.success("Saved");
    }
    return true;
  }

  function patch(patch: Partial<Details>) {
    setForm((f) => ({ ...f, ...patch }));
  }

  function patchJob(key: JobKey, value: string) {
    setForm((f) => ({ ...f, job: { ...f.job, [key]: value } }));
  }

  async function saveAll(e?: FormEvent) {
    e?.preventDefault();
    await commit({
      ...form,
      phone: form.phone.trim(),
      website: form.website.trim(),
      job: JOB_KEYS.reduce((acc, k) => {
        acc[k] = (form.job[k] ?? "").trim();
        return acc;
      }, {} as Record<JobKey, string>),
    });
  }

  /* ── Skills ── */

  /** Saves only the skill list — the other inputs keep their edits, and the
      add box stays exactly where it is. */
  async function commitSkills(nextSkills: string[]): Promise<boolean> {
    const merged: Profile = { ...baselineRef.current, skills: nextSkills };
    setSaving(true);
    const result = await persistProfile(baselineRef.current, merged);
    setSaving(false);
    if (!result.ok) {
      haptic("error");
      setErrors(result.errors ?? {});
      if (result.errors) {
        toast.error(Object.values(result.errors)[0] ?? "Some fields need attention");
      } else {
        toast.error(result.message ?? "The change could not be saved.");
      }
      return false;
    }
    setErrors({});
    baselineRef.current = result.outcome.profile;
    const kept = result.outcome.profile.skills ?? nextSkills;
    const held = result.outcome.unsupported.map((field) => FIELD_WORDS[field] ?? field);
    setForm((f) => ({ ...f, skills: kept }));
    if (held.length > 0) {
      toast.error(`Saved — kept on this device only: ${held.join(", ")}`);
    }
    return true;
  }

  /** A skill is only added once the account has taken the list. */
  async function addSkill() {
    const name = skillDraft.trim();
    if (!name) return;
    if (form.skills.length >= MAX_SKILLS) {
      haptic("error");
      toast.error(`You can list up to ${MAX_SKILLS} skills`);
      return;
    }
    if (form.skills.some((s) => s.toLowerCase() === name.toLowerCase())) {
      haptic("error");
      toast.error("That skill is already listed");
      return;
    }
    if (await commitSkills([...form.skills, name])) {
      setSkillDraft("");
      toast.success(`${name} added`);
    }
  }

  async function removeSkill(skill: string) {
    const ok = await commitSkills(form.skills.filter((s) => s !== skill));
    // Said as removed only when the account agreed it was.
    if (ok) toast.success(`${skill} removed`);
  }

  const full = form.skills.length >= MAX_SKILLS;

  if (!loaded) return <PageSkeleton title="Personal details" sections={2} />;

  return (
    <SettingsPage title="Personal details" wide>
      <form onSubmit={(e) => void saveAll(e)} noValidate className="ep-form">
        {/* ── Contact ─────────────────────────────────────────────── */}
        <section>
          <h2 className="text-title2 font-semibold tracking-[-0.02em] text-fg">Contact</h2>
          <p className="mt-1.5 max-w-[62ch] text-callout leading-[1.5] text-text-3">
            How people reach you. Your email is fixed to the account.
          </p>

          <div className="mt-6 grid gap-6 sm:grid-cols-2 [&>*]:min-w-0">
            <div className="sm:col-span-2">
              <span className="tb-label">Email</span>
              <div className="relative">
                <Input
                  aria-label="Email"
                  type="email"
                  value={form.email}
                  disabled
                  readOnly
                  autoComplete="email"
                  className="cursor-not-allowed pr-11 text-callout"
                />
                <Lock
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 right-3.5 size-[18px] -translate-y-1/2 text-text-3"
                  strokeWidth={2}
                />
              </div>
              {form.email ? (
                <p className="tb-hint tb-hint-ok">Confirmed — email is fixed to your account.</p>
              ) : (
                <p className="tb-hint">No email on this account.</p>
              )}
            </div>

            <div>
              <span className="tb-label">Phone</span>
              <Input
                aria-label="Phone"
                type="tel"
                value={form.phone}
                onChange={(e: ChangeEvent<HTMLInputElement>) => patch({ phone: e.target.value })}
                placeholder="+977 98XXXXXXXX"
                invalid={!!errors.phone}
                autoComplete="tel"
              />
              {errors.phone ? (
                <p role="alert" className="tb-hint tb-error">
                  {errors.phone}
                </p>
              ) : (
                <p className="tb-hint">Clearing the box removes it.</p>
              )}
            </div>

            <div>
              <span className="tb-label">Website</span>
              <Input
                aria-label="Website"
                type="url"
                value={form.website}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  patch({ website: e.target.value })
                }
                placeholder="https://yoursite.com"
                invalid={!!errors.website}
                autoComplete="url"
              />
              {errors.website ? (
                <p role="alert" className="tb-hint tb-error">
                  {errors.website}
                </p>
              ) : (
                <p className="tb-hint">Shown as a link on your public profile.</p>
              )}
            </div>
          </div>
        </section>

        {/* ── Work ────────────────────────────────────────────────── */}
        <section className="mt-10 border-t border-divider pt-8">
          <h2 className="text-title2 font-semibold tracking-[-0.02em] text-fg">Work</h2>
          <p className="mt-1.5 max-w-[62ch] text-callout leading-[1.5] text-text-3">
            Your current role, shown on your profile. Optional — fill what you like.
          </p>

          <div className="mt-6 grid gap-6 sm:grid-cols-2 [&>*]:min-w-0">
            {JOB_KEYS.map((k) => (
              <div key={k}>
                <span className="tb-label">{JOB_FIELDS[k].label}</span>
                <Input
                  aria-label={JOB_FIELDS[k].label}
                  value={form.job[k] ?? ""}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => patchJob(k, e.target.value)}
                  placeholder={JOB_FIELDS[k].placeholder}
                  invalid={!!errors[JOB_ERROR_KEY[k]]}
                />
                {errors[JOB_ERROR_KEY[k]] ? (
                  <p role="alert" className="tb-hint tb-error">
                    {errors[JOB_ERROR_KEY[k]]}
                  </p>
                ) : k === "start" ? (
                  /* The column holds ten characters and the account asks for
                     `2024-01`; said here because a refusal that arrives as a
                     toast is not something to act on. */
                  <p className="tb-hint">
                    {"A year, or a year and a month — 2022, or 2024-01."}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </section>

        {/* ── Skills ──────────────────────────────────────────────── */}
        <section className="mt-10 border-t border-divider pt-8">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-title2 font-semibold tracking-[-0.02em] text-fg">Skills</h2>
            <span className="text-caption1 font-semibold tabular-nums text-text-3">
              {form.skills.length}/{MAX_SKILLS}
            </span>
          </div>
          <p className="mt-1.5 max-w-[62ch] text-callout leading-[1.5] text-text-3">
            A few topics that describe you. Tap one to remove it.
          </p>

          {form.skills.length > 0 ? (
            <ul className="mt-5 flex flex-wrap gap-2" aria-label="Your skills">
              {form.skills.map((skill) => (
                <li key={skill}>
                  <button
                    type="button"
                    disabled={saving}
                    aria-label={`Remove ${skill}`}
                    onClick={() => {
                      if (saving) return;
                      haptic("light");
                      void removeSkill(skill);
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-fill px-3.5 font-sans text-footnote leading-none font-semibold text-fg transition-colors hover:bg-danger/15 hover:text-danger-text disabled:opacity-60"
                  >
                    {skill}
                    <span aria-hidden className="text-text-3">×</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1">
              <Input
                aria-label="New skill"
                value={skillDraft}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setSkillDraft(e.target.value)}
                onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void addSkill();
                  }
                }}
                placeholder="Add a skill — TypeScript"
                disabled={full || saving}
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={() => void addSkill()}
              disabled={full || saving || !skillDraft.trim()}
              className="h-14 w-full shrink-0 text-headline sm:w-auto sm:min-w-[160px]"
            >
              Add skill
            </Button>
          </div>

          {errors.skills ? (
            <Helper className="mt-3" tone="danger">
              {errors.skills}
            </Helper>
          ) : full ? (
            <Helper className="mt-3">
              {"That's all"} {MAX_SKILLS} {"— remove one to make room for another."}
            </Helper>
          ) : null}
        </section>

        {/* ── Save ────────────────────────────────────────────────── */}
        <div className="mt-10 border-t border-divider pt-7">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={saving}
            disabled={saving}
            className="h-14 w-full text-headline"
          >
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>
    </SettingsPage>
  );
}
