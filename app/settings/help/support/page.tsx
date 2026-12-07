"use client";

import Link from "next/link";
import { ChevronLeft } from "@tirbeo/design-tokens";
import { useEffect, useState } from "react";

import {
  Prose,
  StatementActions,
  StatementBody,
  StatementHead,
  StatementSection,
} from "@/components/statement";
import { SettingsPage } from "@/components/settings-shell";
import { SupportPill } from "@/lib/support";
import { SignOutPill } from "@/components/account-lock";
import { apiJson } from "@/lib/api";
import { ago } from "@/lib/dates";

/* The fast support door. One screen, one door: write the request here, or
   fall back to a mail app from inside the same sheet.

   The desk keeps one open thread per account per subject, so a second filing
   with the same subject joins the thread that already exists. So when a
   conversation is already open, this screen drops the introduction entirely
   and becomes that conversation's door: the list of open threads, and one
   action that opens the one this screen files under. */

/** The subject this screen files under, kept in step with the button below. */
const PAGE_SUBJECT = "General support";

type OpenThread = {
  ref: string;
  subject: string;
  status: "open" | "answered" | "closed";
  waitingOn: "you" | "the team" | null;
  lastAt: string;
  unread: boolean;
  replies: number;
};

function statusLine(thread: OpenThread) {
  if (thread.waitingOn) return `Waiting on ${thread.waitingOn}`;
  return thread.status === "answered" ? "Answered" : "Open";
}

export default function SupportPage() {
  /* `null` while the read is in flight, so the footer does not offer a new
     request for a subject that already has one open and then take it away. */
  const [open, setOpen] = useState<OpenThread[] | null>(null);

  useEffect(() => {
    let alive = true;
    apiJson<{ threads: OpenThread[] }>("/api/support/threads")
      .then((d) => {
        if (alive) setOpen(d.threads.filter((t) => t.status !== "closed"));
      })
      .catch(() => {
        /* An unread inbox is not a reason to withhold the composer. */
        if (alive) setOpen([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  const current =
    open?.find((t) => t.subject.trim().toLowerCase() === PAGE_SUBJECT.toLowerCase()) ?? null;
  const hasOpen = !!open && open.length > 0;

  return (
    <SettingsPage>
      {hasOpen ? (
        /* A conversation is waiting, so the essay about what support does is
           in the way. What this screen owes the reader now is the list and the
           one action that reaches it. */
        <div className="mx-auto w-full max-w-[680px] px-6 pt-8 pb-16 sm:pt-12">
          <div className="flex items-baseline justify-between gap-4 border-t-2 border-fg/80 pt-3">
            <span className="text-caption1 font-semibold tracking-[0.16em] text-fg uppercase">
              Support
            </span>
            <span className="text-caption1 font-medium tracking-[0.16em] text-muted uppercase">
              Settings
            </span>
          </div>

          <Link
            href="/settings"
            className="mt-8 inline-flex items-center gap-2 text-small text-text-2 hover:text-fg"
          >
            <ChevronLeft className="size-[18px]" strokeWidth={2} /> Back to settings
          </Link>

          <h1 className="mt-6 max-w-[24ch] text-large leading-[1.08] font-semibold tracking-[-0.035em] text-balance sm:text-display">
            Open conversations
          </h1>
          <p className="mt-6 max-w-[56ch] text-body leading-[1.6] text-fg/80">
            Continue where you left off — a person reads every message.
          </p>

          <ul className="mt-9 flex flex-col border-t border-divider">
            {open!.map((thread) => (
              <li key={thread.ref}>
                <Link
                  href={`/support/thread/${encodeURIComponent(thread.ref)}`}
                  className="flex items-center justify-between gap-4 border-b border-divider py-4 transition-colors hover:text-link active:opacity-70"
                >
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-body font-medium text-fg">
                        {thread.subject || "Support"}
                      </span>
                      {thread.unread ? (
                        <span aria-hidden className="size-2 shrink-0 rounded-full bg-accent" />
                      ) : null}
                    </span>
                    <span className="mt-1 block truncate text-caption1 text-text-3">
                      {statusLine(thread)} · {ago(new Date(thread.lastAt).getTime())}
                    </span>
                  </span>
                  <span className="shrink-0 text-caption1 font-semibold tracking-[0.08em] text-accent-text uppercase">
                    Open
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <Link
            href="/support/threads"
            className="mt-6 inline-block text-caption1 text-accent underline underline-offset-2"
          >
            View every thread
          </Link>
        </div>
      ) : (
        <div className="w-full">
          <div className="flex items-baseline justify-between gap-4 border-t-2 border-fg/80 pt-3">
            <span className="text-caption1 font-semibold tracking-[0.16em] text-fg uppercase">
              Support
            </span>
            <span className="text-caption1 font-medium tracking-[0.16em] text-muted uppercase">
              Settings
            </span>
          </div>

          <div className="mt-9">
            <StatementHead
              title="Write to support"
              sub="A person reads every request. Your words come back attached to the reference, so the two can be read together on this screen and on your other devices."
              avatar={false}
            />
          </div>

          <StatementBody>
            <StatementSection label="What this desk can do">
              <Prose>
                Anything this desk can do, it does now and without a question: appeal a decision,
                ask the account a question, flag a record it does not match. The answer pages live
                under Account status when a decision has been made, and the rest stays here.
              </Prose>
            </StatementSection>
          </StatementBody>

          <div className="mt-10 border-t border-divider pt-6">
            <StatementActions
              primary={
                current ? (
                  <Link
                    href={`/support/thread/${encodeURIComponent(current.ref)}`}
                    className="btn btn-primary w-full max-w-full"
                  >
                    Open conversation
                  </Link>
                ) : (
                  <SupportPill
                    refCode={null}
                    subject={PAGE_SUBJECT}
                    lines={["No decision attached — this is just a question or a flag."]}
                    label="Write a request"
                    variant="primary"
                  />
                )
              }
              quiet={<SignOutPill />}
            />
          </div>

          <p className="mt-8 text-caption1 leading-relaxed text-muted">
            <Link href="/support/threads" className="text-accent underline underline-offset-2">
              View your support threads
            </Link>
          </p>
        </div>
      )}
    </SettingsPage>
  );
}
