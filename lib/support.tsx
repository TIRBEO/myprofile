"use client";

/* ═══════════════════════════════════════════════════════════════════
   "Email support" — one door, from every screen that can go wrong

   A person reporting a problem should not have to retype what the app already
   knows, and should not have to read it back either. So the sheet opens on the
   one thing they came to do — the message box — and the record's own facts sit
   under it, quiet, in the order they matter: what happened, when, on what.
   The reference is the last line, not the first: it is only needed when
   somebody replies.

   What they type goes to the account as a support request: a row in the event
   ledger, a copy in their inbox, and a copy for the people on the other end,
   all three quoting the same reference. The mail-app route stays, underneath —
   some days a mailbox with the thread in it is what someone wants.

   Pressing Send a second time is not a second request. While an answer is
   outstanding the desk keeps one open record per issue, so a note about the same
   subject joins the thread that exists, and words already on it are not written
   again. A note about something else opens its own thread, so an answer to the
   first problem never reads as an answer to the second. The sheet says which of
   those happened and hands over the link to the thread, rather than minting a
   reference nobody filed.
   ═══════════════════════════════════════════════════════════════════ */

import { useState } from "react";
import { ArrowUpRight, CheckCircle2, Clock, MessageCircle } from "@tirbeo/design-tokens";

import { Field, Sheet, SheetActions, Textarea, cn } from "@/components/ig-ui";
import { ApiError, apiJson } from "@/lib/api";
import { ago } from "@/lib/dates";
import { haptic } from "@/lib/haptics";
import { loadThread, speaker, type Thread } from "@/lib/support-thread";
import { useToast } from "@/lib/use-toast";
import { trackError } from "@/lib/telemetry";

export const SUPPORT_EMAIL = "support@tirbeo.com";

/** Mirrors the desk's own floor and ceiling (`features/support/requests.ts`),
    so the send button tells the truth before the server has to. */
export const MIN_MESSAGE = 20;
export const MAX_MESSAGE = 4000;

/** One fact about the record. The callers write `Label: value`; the sheet sets
    the label in a column so the values line up, and the mail sends the plain
    line back. */
type Fact = { label: string | null; value: string };

function factsOf(lines: (string | null | undefined | false)[], ref?: string | null): Fact[] {
  const kept = lines
    .filter(Boolean)
    .map((line) => String(line))
    // One reference, at the end, whatever the caller's own list carried — the
    // record screens already show the code above the pill, and a raw row id is
    // a query parameter, not a fact anybody can read aloud.
    .filter((line) => !/^(event reference|record id)\s*:/i.test(line));
  return [...kept, ...(ref ? [`Reference: ${ref}`] : [])].map((line) => {
    const at = line.indexOf(":");
    return at > 0 && at <= 24
      ? { label: line.slice(0, at).trim(), value: line.slice(at + 1).trim() }
      : { label: null, value: line };
  });
}

const asText = (facts: Fact[]): string[] =>
  facts.map((fact) => (fact.label ? `${fact.label}: ${fact.value}` : fact.value));

export function supportMailto(
  subject: string,
  lines: (string | null | undefined | false)[],
  note?: string,
  ref?: string | null,
): string {
  const facts = asText(factsOf(lines, ref)).join("\n");
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "unknown";
  const body = [
    "Tirbeo support,",
    "",
    "I'm writing about the account screen below.",
    "",
    facts,
    "",
    `Reported: ${new Date().toISOString()}`,
    `Browser: ${ua}`,
    "",
    "My note:",
    "---",
    ...(note ? ["", note] : []),
  ].join("\n");
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** What the desk answered with: the reference, and which of the three things
    the send actually was. `apiJson` throws on a non-2xx, so a filing that
    reaches this shape went somewhere real. */
type Filing = {
  ref: string;
  /** The note joined the thread that was already open on the account. */
  intoThread?: boolean;
  /** Those exact words are already the last thing on that thread, so nothing
      was written — the send was a second press, not a second message. */
  alreadyOnRecord?: boolean;
};

type ExistingThread = {
  ref: string;
  subject: string;
  status: "open" | "answered" | "closed";
  waitingOn: "you" | "the team" | null;
  lastAt: string | null;
  unread: boolean;
  replies: number;
};

/** The same grouping the desk uses (`subjectKey` in
    `features/support/requests`): a "Re:" prefix, case and extra spaces are not
    a different issue. */
function subjectKey(value: string): string {
  return value
    .replace(/^\s*re:\s*/i, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Is a conversation already open on this subject?
 *
 *  The desk keeps one open thread per account per subject, so this is the
 *  question that turns "Email support" into "Open conversation" instead of a
 *  composer whose send would only join the thread that is already there. A
 *  failed read is not a reason to withhold the composer — the send has its own
 *  answer — so a failure simply means "no thread I can see". */
async function findOpenThread(subject: string): Promise<ExistingThread | null> {
  try {
    const res = await apiJson<{ threads: ExistingThread[] }>("/api/support/threads");
    const key = subjectKey(subject);
    return (
      (res.threads ?? []).find(
        (thread) => thread.status !== "closed" && subjectKey(thread.subject) === key,
      ) ?? null
    );
  } catch {
    return null;
  }
}

/** The toast, in the words that answer the question the person actually has:
    did the desk get it, and do they need to press the button again? */
function outcomeOf(filing: Filing): string {
  if (filing.alreadyOnRecord) return "Those words are already on your open record — it is still open.";
  if (filing.intoThread) return "Sent onto your open conversation for this issue.";
  return "Sent — your message is on the record.";
}

/** The same three answers, in the sentence the panel leaves up after the toast
    has gone. */
function sentenceOf(filing: Filing) {
  if (filing.alreadyOnRecord) {
    return (
      <>
        Nothing was added — those words are already on your open record for this subject, and that
        record is still open. Write something new when there is something new to say.
      </>
    );
  }
  if (filing.intoThread) {
    return (
      <>
        It joined your open conversation for this subject, so the whole thread stays in one place.
      </>
    );
  }
  return (
    <>
      Your message is on the record. Quote the reference if you write again about this issue.
    </>
  );
}

/** The text-pill every blocked/status page carries.
 *
 *  `mailOnly` is for the screens that know they have no account to file
 *  against — signed out, or an account that will not answer. There the sheet
 *  would be a form that can only fail, so the pill goes straight to the mail
 *  app with the same details attached. */
export function SupportPill({
  subject,
  lines,
  refCode,
  label = "Email support",
  mailOnly = false,
  variant = "secondary",
}: {
  subject: string;
  lines: (string | null | undefined | false)[];
  /** The code that answers for this record — shown once, last, and quoted in
      the mail so a reply finds the row. */
  refCode?: string | null;
  label?: string;
  mailOnly?: boolean;
  /** The stand-alone support screen makes this the page's one primary action;
      every other caller keeps the quiet secondary pill. */
  variant?: "primary" | "secondary";
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [filing, setFiling] = useState<Filing | null>(null);
  /** The filing did not go through. Not a dead end — the note is still here,
      and the one door that cannot fail is the mail app on this device. */
  const [unfiled, setUnfiled] = useState(false);
  /** A conversation this subject already has, found before the composer is
      shown so an existing thread is opened rather than duplicated. */
  const [existing, setExisting] = useState<ExistingThread | null>(null);
  const [checking, setChecking] = useState(false);
  /** The conversation itself, read once the list says it exists — the sheet
      shows its last message rather than only its name. */
  const [existingDetail, setExistingDetail] = useState<Thread | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const trimmed = message.trim();
  const short = trimmed.length < MIN_MESSAGE;
  const attached = factsOf(lines, refCode);
  const threadPreview = existingDetail?.messages?.length
    ? existingDetail.messages[existingDetail.messages.length - 1]
    : null;
  const threadStatus =
    existing?.waitingOn === "you"
      ? "Waiting on you"
      : existing?.waitingOn === "the team"
        ? "Waiting on support"
        : existing?.status === "answered"
          ? "Answered"
          : "Open";
  const needsYou = existing?.waitingOn === "you" || !!existing?.unread;
  const replyCount = existingDetail?.messages.length ?? existing?.replies ?? 0;
  const threadLastAt = existingDetail?.lastAt ?? existing?.lastAt ?? null;
  const openRef = filing?.ref ?? existing?.ref ?? null;

  if (mailOnly) {
    return (
      <a href={supportMailto(subject, lines, undefined, refCode)} className="btn btn-secondary">
        {label}
      </a>
    );
  }

  /** Put the found thread on screen and read its last message in the
      background. A detail read that fails still leaves the door open — the
      card is the conversation's handle, not its contents. */
  function revealThread(thread: ExistingThread) {
    setExisting(thread);
    setExistingDetail(null);
    setDetailLoading(true);
    loadThread(thread.ref)
      .then((detail) => setExistingDetail(detail))
      .catch(() => {
        /* The Open conversation link below still works. */
      })
      .finally(() => setDetailLoading(false));
  }

  /** Look for the open thread first; a read that fails still gets the
      composer, because the send itself is the authority. */
  async function openSheet() {
    setOpen(true);
    setChecking(true);
    setExistingDetail(null);
    const thread = await findOpenThread(subject);
    setChecking(false);
    if (thread) revealThread(thread);
  }

  async function send() {
    setSending(true);
    try {
      const filed = await apiJson<Filing>("/api/support/request", {
        method: "POST",
        body: JSON.stringify({
          subject,
          message: trimmed,
          /* The record's facts ride beside the note, not inside it: staff get
             the context, the conversation the person reads stays their words. */
          context: asText(attached).join("\n").slice(0, 2000),
        }),
      });
      setFiling(filed);
      setUnfiled(false);
      // The record holds these words now, whatever the thread did with them.
      setMessage("");
      haptic("success");
      toast.success(outcomeOf(filed));
    } catch (err) {
      haptic("error");
      trackError("support.send", err);
      /* A refused send can mean the desk already had a thread on this
         subject. That is not a dead end to report as an error — it is the
         conversation to open. */
      const thread = await findOpenThread(subject);
      if (thread) {
        setUnfiled(false);
        revealThread(thread);
        toast.success("You already have an open conversation about this.");
      } else {
        setUnfiled(true);
        toast.error(
          err instanceof ApiError && err.message ? err.message : "The message couldn't be sent.",
        );
      }
    } finally {
      setSending(false);
    }
  }

  const close = () => {
    setOpen(false);
    setFiling(null);
    setExisting(null);
    setExistingDetail(null);
    setDetailLoading(false);
    setChecking(false);
  };

  return (
    <>
      <button
        type="button"
        className={
          variant === "primary"
            ? "btn btn-primary w-full max-w-full"
            : "btn btn-secondary w-full max-w-full"
        }
        onClick={() => void openSheet()}
      >
        {label}
      </button>
      {open && (
        <Sheet
          icon={
            filing ? (
              <span className="grid size-10 place-items-center rounded-xl border border-divider bg-surface-2 text-accent-text">
                <CheckCircle2 className="size-[20px]" strokeWidth={1.9} />
              </span>
            ) : undefined
          }
          title={filing ? "On the record" : existing ? "Open conversation" : "Email support"}
          description={
            filing
              ? "Your message is on the record."
              : existing
                ? "One conversation per subject keeps the whole history under one reference."
                : "Type below. The rest travels with it."
          }
          onClose={close}
          footer={
            openRef ? (
              <div className="flex flex-col gap-2 px-4 py-4 sm:px-5">
                <a
                  href={`/support/thread/${encodeURIComponent(openRef)}`}
                  className="btn btn-primary w-full justify-center gap-2"
                >
                  Open conversation
                  <ArrowUpRight className="size-[17px]" strokeWidth={2.2} aria-hidden />
                </a>
                <button
                  type="button"
                  onClick={close}
                  className="text-center text-footnote font-medium text-muted transition-colors hover:text-fg"
                >
                  Done
                </button>
              </div>
            ) : checking ? (
              <div className="px-4 py-4 text-center text-caption1 text-muted sm:px-5">
                Just a moment…
              </div>
            ) : (
              <SheetActions
                cancelLabel="Cancel"
                onCancel={() => setOpen(false)}
                confirmLabel="Send message"
                onConfirm={() => void send()}
                disabled={short}
                loading={sending}
              />
            )
          }
        >
          {filing ? (
            <div className="space-y-4">
              <p className="text-subhead leading-relaxed text-text-2">{sentenceOf(filing)}</p>
              <div className="rounded-xl border border-divider bg-surface-2/50 px-4 py-3">
                <p className="text-caption1 font-semibold tracking-[0.06em] text-muted uppercase">
                  Conversation
                </p>
                <p className="mt-1 text-subhead font-medium text-fg">{subject}</p>
                <p className="mt-0.5 font-mono text-caption1 tracking-tight text-text-3">
                  {filing.ref}
                </p>
              </div>
            </div>
          ) : checking ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-divider bg-surface-2/50 px-4 py-4">
                <span className="skeleton block h-3 w-24 rounded" />
                <span className="skeleton mt-3 block h-4 w-2/3 rounded" />
                <span className="skeleton mt-2 block h-3 w-1/2 rounded" />
              </div>
              <p className="text-footnote leading-relaxed text-muted">
                Looking for a conversation already open on this subject.
              </p>
            </div>
          ) : existing ? (
            <div className="space-y-4">
              <div className="overflow-hidden rounded-xl border border-divider bg-surface-2/50">
                <div className="flex items-start gap-3 px-4 py-4">
                  <span
                    className={cn(
                      "grid size-10 shrink-0 place-items-center rounded-xl border",
                      needsYou
                        ? "border-accent/25 bg-accent/10 text-accent-text"
                        : "border-divider bg-surface-3 text-text-2",
                    )}
                  >
                    <MessageCircle className="size-[20px]" strokeWidth={1.9} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-divider bg-bg/40 px-2 py-0.5 text-caption1 font-semibold tracking-[0.06em] text-text-2 uppercase">
                        <span
                          className={cn(
                            "size-1.5 rounded-full",
                            needsYou ? "bg-accent" : "bg-text-4",
                          )}
                        />
                        {threadStatus}
                      </span>
                      {existing.unread ? (
                        <span className="inline-flex items-center rounded-full bg-accent/12 px-2 py-0.5 text-caption1 font-semibold text-accent-text">
                          Unread reply
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-2 truncate text-headline leading-snug text-fg">
                      {existing.subject || "Support conversation"}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption1 text-muted">
                      <span className="font-mono tracking-tight text-text-2">{existing.ref}</span>
                      <span aria-hidden className="text-fg/20">
                        ·
                      </span>
                      <span>
                        {replyCount} {replyCount === 1 ? "message" : "messages"}
                      </span>
                      {threadLastAt ? (
                        <>
                          <span aria-hidden className="text-fg/20">
                            ·
                          </span>
                          <span>Updated {ago(new Date(threadLastAt).getTime())}</span>
                        </>
                      ) : null}
                    </div>
                  </div>
                </div>

                {threadPreview ? (
                  <div className="border-t border-divider px-4 py-3">
                    <p className="flex items-center gap-1.5 text-caption1 font-semibold tracking-[0.06em] text-muted uppercase">
                      <Clock className="size-[13px]" strokeWidth={2} aria-hidden />
                      {speaker(threadPreview.from)}
                      <span aria-hidden className="text-fg/20">
                        ·
                      </span>
                      {ago(new Date(threadPreview.at).getTime())}
                    </p>
                    <p className="mt-1.5 line-clamp-3 text-subhead leading-relaxed text-text-2">
                      {threadPreview.text}
                    </p>
                  </div>
                ) : detailLoading ? (
                  <div className="border-t border-divider px-4 py-3">
                    <span className="skeleton block h-3 w-28 rounded" />
                    <span className="skeleton mt-2 block h-3 w-3/4 rounded" />
                    <span className="skeleton mt-1.5 block h-3 w-1/2 rounded" />
                  </div>
                ) : null}
              </div>

              <p className="text-footnote leading-relaxed text-muted">
                Reply there and the whole exchange stays together — one subject, one reference, one
                history a person can read from the beginning.
              </p>
            </div>
          ) : (
            <>
              <div className="-mx-4 sm:-mx-5">
                <Field
                  label="Your message"
                  hint={
                    short && trimmed.length > 0
                      ? `${MIN_MESSAGE - trimmed.length} more characters, and we can act on it.`
                      : undefined
                  }
                  action={
                    <span className="text-caption1 tabular-nums text-muted">
                      {trimmed.length}/{MAX_MESSAGE}
                    </span>
                  }
                >
                  <Textarea
                    value={message}
                    maxLength={MAX_MESSAGE}
                    rows={6}
                    className="min-h-[132px] resize-y text-subhead leading-relaxed"
                    placeholder="What happened, and what you were trying to do."
                    onChange={(event) => setMessage(event.target.value)}
                  />
                </Field>
              </div>

              {unfiled && (
                <div className="mt-4 rounded-xl border border-divider bg-surface-2 px-4 py-3 text-footnote leading-relaxed break-words text-text-2">
                  Nothing was filed and your note is still here.{" "}
                  <a
                    href={supportMailto(subject, lines, trimmed, refCode)}
                    className="text-accent underline underline-offset-2"
                  >
                    Send it from your mail app
                  </a>
                  .
                </div>
              )}

              {/* One mail-app door, not two: when a filing has just failed the
                  notice carries it, and the standing line would only repeat it
                  two lines below. */}
              {!unfiled && (
                <p className="mt-4 text-small leading-relaxed text-muted">
                  Only the support team sees this. It goes to{" "}
                  <span className="text-text-2">{SUPPORT_EMAIL}</span>, or{" "}
                  <a
                    href={supportMailto(subject, lines, undefined, refCode)}
                    className="text-accent underline underline-offset-2"
                  >
                    write it in your own mail app
                  </a>
                  .
                </p>
              )}
            </>
          )}
        </Sheet>
      )}
    </>
  );
}
