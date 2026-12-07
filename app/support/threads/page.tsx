"use client";

import Link from "next/link";
import { Inbox, Plus } from "@tirbeo/design-tokens";
import { useEffect, useMemo, useState } from "react";

import { SearchField, cn } from "@/components/ig-ui";
import { ThemeToggle } from "@/components/theme-toggle";
import { ApiError, apiJson } from "@/lib/api";
import { ago } from "@/lib/dates";

type InboxThread = {
  ref: string;
  subject: string;
  status: "open" | "answered" | "closed";
  waitingOn: "you" | "the team" | null;
  lastAt: string;
  unread: boolean;
  replies: number;
};

const STATUS_TONE: Record<InboxThread["status"], string> = {
  open: "bg-accent/12 text-accent-text",
  answered: "bg-surface-3 text-text-2",
  closed: "bg-surface-3 text-text-4",
};

export default function SupportThreadsInboxPage() {
  const [threads, setThreads] = useState<InboxThread[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    apiJson<{ threads: InboxThread[] }>("/api/support/threads")
      .then((d) => setThreads(d.threads))
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn’t open the mailbox."))
      .finally(() => setLoading(false));
  }, []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.subject.toLowerCase().includes(q) ||
        t.ref.toLowerCase().includes(q) ||
        t.status.toLowerCase().includes(q),
    );
  }, [threads, query]);

  const unread = threads.filter((t) => t.unread).length;

  const summary = loading
    ? "Opening your mailbox…"
    : error
      ? "The mailbox didn’t open."
      : threads.length === 0
        ? "No conversations yet."
        : `${threads.length} ${threads.length === 1 ? "conversation" : "conversations"}${unread ? `, ${unread} unread` : ""}`;

  return (
    <div className="min-h-dvh">
      <div className="mx-auto w-full max-w-[1152px] px-5 pb-14 sm:px-6">
        {/* Title row — the page's one action sits on the same line where it fits. */}
        <div className="flex flex-wrap items-end justify-between gap-3 pt-7 pb-6">
          <div className="min-w-0">
            <h1 className="text-display leading-[1.1] font-semibold tracking-tight">
              Support conversations
            </h1>
            <p className="mt-1.5 text-body text-text-3">{summary}</p>
          </div>
          <div className="flex items-center gap-1.5">
            <ThemeToggle size={48} />
            <Link href="/settings/help/support" className="btn btn-primary">
              <Plus className="size-[19px]" strokeWidth={2.4} aria-hidden />
              New message
            </Link>
          </div>
        </div>

        {!loading && !error && threads.length > 0 ? (
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Search conversations"
            className="mb-4 [&_input]:rounded-full [&_input]:bg-input"
          />
        ) : null}

        {loading ? (
          <div className="mt-2 space-y-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <span key={i} className="skeleton block h-[110px] rounded-2xl" />
            ))}
          </div>
        ) : error ? (
          <div className="mt-2 rounded-2xl border border-danger/30 bg-danger/8 px-6 py-5 text-body text-danger">
            {error}
          </div>
        ) : threads.length === 0 ? (
          <div className="mt-2 mb-8 flex flex-col items-center rounded-2xl border border-hairline bg-surface-2/40 px-6 py-14 text-center">
            <span className="grid size-[68px] place-items-center rounded-full bg-surface-3 text-muted">
              <Inbox className="size-[29px]" strokeWidth={1.8} aria-hidden />
            </span>
            <p className="mt-5 text-subtitle font-semibold">No conversations yet</p>
            <p className="mt-1.5 mb-7 max-w-[40ch] text-callout leading-relaxed text-text-3">
              Write to the team and the answer lands here, under one reference you can quote again.
            </p>
            <Link href="/settings/help/support" className="btn btn-primary">
              Write a message
            </Link>
          </div>
        ) : shown.length === 0 ? (
          <p className="mt-4 text-body text-text-3">Nothing matches “{query.trim()}”.</p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {shown.map((thread) => (
              <ThreadRow key={thread.ref} thread={thread} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** One conversation, the whole row a link — a list you have to aim at is a
    list that isn't finished. The tile carries the subject's first letter
    rather than a glyph, so six conversations are told apart at a glance. */
function ThreadRow({ thread }: { thread: InboxThread }) {
  const initial = (thread.subject.trim()[0] || "?").toUpperCase();

  return (
    <li>
      <Link
        href={`/support/thread/${encodeURIComponent(thread.ref)}`}
        className="flex items-start gap-4 rounded-2xl border border-hairline bg-surface-2/40 px-5 py-5 transition-colors hover:bg-surface-2 active:bg-fill-press sm:px-6"
      >
        <span
          aria-hidden
          className="relative mt-0.5 grid size-12 shrink-0 place-items-center rounded-xl bg-surface-3 text-lead font-semibold text-text-2"
        >
          {initial}
          {thread.unread ? (
            <span className="absolute -top-0.5 -right-0.5 size-3 rounded-full bg-accent ring-2 ring-bg" />
          ) : null}
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span
              className={cn(
                "truncate text-subtitle leading-snug text-fg",
                thread.unread ? "font-semibold" : "font-medium",
              )}
            >
              {thread.subject || "Support request"}
            </span>
            <time dateTime={thread.lastAt} className="shrink-0 text-small text-text-3">
              {ago(new Date(thread.lastAt).getTime())}
            </time>
          </span>

          <span className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-subhead text-text-3">
            <span
              className={cn(
                "rounded-full px-3 py-1 text-subhead font-medium",
                STATUS_TONE[thread.status],
              )}
            >
              {thread.status}
            </span>
            {thread.waitingOn ? <span>Waiting on {thread.waitingOn}</span> : null}
            {thread.replies > 0 ? (
              <span>
                {thread.replies} {thread.replies === 1 ? "reply" : "replies"}
              </span>
            ) : null}
          </span>

          <span className="mt-1.5 block truncate font-mono text-small text-text-4">
            {thread.ref}
          </span>
        </span>
      </Link>
    </li>
  );
}
