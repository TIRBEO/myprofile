"use client";

import { ArrowLeft, Loader2, Send, X } from '@tirbeo/design-tokens';

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

import { Textarea, cn } from "@/components/ig-ui";
import { useReauthGuard } from "@/components/reauth-sheet";
import { ApiError, csrfToken } from "@/lib/api";
import { wasDeclined } from "@/lib/reauth";
import { haptic } from "@/lib/haptics";
import { redirectToLogin } from "@/lib/session";
import {
  MAX_REPLY,
  closeThread,
  loadThread,
  postFollowup,
  replyState,
  type Thread,
  type ThreadMessage,
} from "@/lib/support-thread";
import { useToast } from "@/lib/use-toast";

/** What the media policy accepts for a chat attachment — photos, a screen
 *  recording, a PDF. The picker is narrowed to the same list, so a file the
 *  server would refuse is never offered in the first place. */
const ATTACH_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/webm",
  "application/pdf",
] as const;
const ATTACH_MAX_BYTES = 25 * 1024 * 1024;

type PendingAttachment = { url: string; type: string; name: string };

/** A file the desk and the account can both see: the upload returns a public
 *  URL, and that URL is what travels inside the message. The renderer below
 *  turns it back into a picture, a player or a file card — so the thread shows
 *  the attachment itself rather than a link nobody wants to read. */
type MessageAttachment = {
  url: string;
  kind: "image" | "video" | "audio" | "document";
  /** The extension as uploaded — ZIP, DOCX, PDF — so the card names the file
      type instead of guessing it is a PDF. */
  ext: string;
};

const IMAGE_EXT = ["jpg", "jpeg", "png", "webp", "gif", "avif", "heic", "heif"];
const VIDEO_EXT = ["mp4", "webm", "mov", "m4v"];
const AUDIO_EXT = ["mp3", "wav", "m4a", "ogg", "aac"];

const ATTACHMENT_URL =
  /https?:\/\/[^\s<>"'`]+?\.(?:jpe?g|png|webp|gif|avif|heic|heif|mp4|webm|mov|m4v|mp3|wav|m4a|ogg|aac|pdf|zip|rar|7z|docx?|xlsx?|pptx?|csv|txt|json|md)(?:\?[^\s<>"'`]*)?/gi;

function extensionOf(url: string): string {
  const name = url.split("?")[0].split("/").pop() ?? "";
  const ext = name.includes(".") ? name.split(".").pop() : "";
  return (ext || "file").toUpperCase();
}

function kindOf(url: string): MessageAttachment["kind"] {
  const ext = extensionOf(url).toLowerCase();
  if (IMAGE_EXT.includes(ext)) return "image";
  if (VIDEO_EXT.includes(ext)) return "video";
  if (AUDIO_EXT.includes(ext)) return "audio";
  return "document";
}

/** One message, split into the pieces a reader sees: the words, and each file
 *  on its own. A message that carries a photo and a PDF becomes two bubbles
 *  rather than one box holding both — different kinds of thing never share a
 *  container. */
type MessagePart =
  | { kind: "text"; text: string }
  | { kind: "file"; attachment: MessageAttachment };

function messageParts(text: string): MessagePart[] {
  const parts: MessagePart[] = [];
  const pattern = new RegExp(ATTACHMENT_URL.source, "gi");
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    const before = text.slice(cursor, match.index).trim();
    if (before) parts.push({ kind: "text", text: before });
    parts.push({
      kind: "file",
      attachment: { url: match[0], kind: kindOf(match[0]), ext: extensionOf(match[0]) },
    });
    cursor = match.index + match[0].length;
  }

  const after = text.slice(cursor).trim();
  if (after) parts.push({ kind: "text", text: after });
  return parts;
}

function composeMessage(draft: string, pending: PendingAttachment[]): string {
  return [draft.trim(), ...pending.map((p) => p.url)].filter(Boolean).join("\n");
}

export default function SupportThreadScreen({ code }: { code: string }) {
  const toast = useToast();
  const { guard, reauthDialog } = useReauthGuard();
  const [thread, setThread] = useState<Thread | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<PendingAttachment[]>([]);
  const [viewer, setViewer] = useState<MessageAttachment | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const load = useCallback(() => {
    loadThread(code)
      .then((t) => {
        setThread(t);
        setFailed(null);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 404) setMissing(true);
        /* The root SessionGuard moves a dead credential to sign-in; this only
           has to keep the thread from rendering into the gap while it does. */
        else if (err instanceof ApiError && err.status === 401) redirectToLogin();
        else setFailed(err instanceof ApiError ? err.message : "The thread did not load.");
      });
  }, [code]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
    return () => window.cancelAnimationFrame(id);
  }, [thread?.messages.length]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 170) + "px";
  }, [draft]);

  /* A conversation is shared, so the screen keeps listening while it is open:
     a staff answer lands without a reload, and the tab catches up the moment
     it comes back. Paused while hidden so a background tab costs nothing. */
  useEffect(() => {
    if (!thread || thread.status === "closed") return;
    const tick = () => {
      if (document.visibilityState === "visible") load();
    };
    const timer = window.setInterval(tick, 5_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [load, thread?.status]);

  async function send() {
    const message = composeMessage(draft, pending);
    if (replyState(message) !== "ready") return;
    setBusy(true);
    try {
      const next = await guard((proof) => postFollowup(code, message, proof));
      setThread(next);
      setDraft("");
      setPending([]);
      haptic("success");
    } catch (err) {
      if (wasDeclined(err)) {
        setBusy(false);
        return;
      }
      haptic("error");
      toast.error(err instanceof ApiError ? err.message : "The message did not go. Nothing was sent.");
    }
    setBusy(false);
  }

  async function close() {
    setBusy(true);
    try {
      setThread(await closeThread(code));
      haptic("success");
    } catch (err) {
      haptic("error");
      toast.error(err instanceof ApiError ? err.message : "The thread stayed open.");
    }
    setBusy(false);
  }

  async function attachFile(file: File) {
    if (!file) return;
    if (!(ATTACH_TYPES as readonly string[]).includes(file.type)) {
      toast.error("Attach a photo, a video or a PDF.");
      return;
    }
    if (file.size > ATTACH_MAX_BYTES) {
      toast.error("That file is too large (25 MB max).");
      return;
    }
    setUploading(true);
    try {
      const csrf = csrfToken();
      const authRes = await fetch("/api/media/uploads", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(csrf ? { "x-csrf-token": csrf } : {}),
        },
        body: JSON.stringify({ kind: "chat", contentType: file.type || "application/octet-stream", sizeBytes: file.size }),
        credentials: "include",
      });
      if (authRes.status === 401) {
        redirectToLogin();
        return;
      }
      if (!authRes.ok) {
        let msg = "Could not start the upload.";
        try { const b = await authRes.json(); msg = b?.error || b?.message || msg; } catch { /* keep the fallback message above */ }
        throw new Error(msg);
      }
      const auth = (await authRes.json()) as { uploadId: string; url: string; headers?: Record<string, string> };

      /* Straight to storage first — it is the fast path and the only one that
         can carry a large file. A bucket with no CORS rule for this origin
         refuses the preflight, which the browser reports as a bare
         "Failed to fetch", so a thrown request and an unhappy status are both
         treated the same: hand the bytes to the API, which signs the write
         itself. */
      const stored = await (async () => {
        try {
          const putRes = await fetch(auth.url, {
            method: "PUT",
            headers: auth.headers || { "content-type": file.type || "application/octet-stream" },
            body: file,
          });
          return putRes.ok;
        } catch {
          return false;
        }
      })();

      if (!stored) {
        const fallback = await fetch("/api/media/uploads/upload", {
          method: "POST",
          headers: {
            "content-type": file.type || "application/octet-stream",
            "x-upload-id": auth.uploadId,
            ...(csrf ? { "x-csrf-token": csrf } : {}),
          },
          body: file,
          credentials: "include",
        });
        if (fallback.status === 401) {
          redirectToLogin();
          return;
        }
        if (!fallback.ok) {
          let msg = "The upload did not finish.";
          try { const b = await fallback.json(); msg = b?.error || b?.message || msg; } catch { /* keep the fallback message above */ }
          throw new Error(msg);
        }
      }
      const completeRes = await fetch("/api/media/uploads/complete", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(csrf ? { "x-csrf-token": csrf } : {}),
        },
        body: JSON.stringify({ uploadId: auth.uploadId }),
        credentials: "include",
      });
      if (completeRes.status === 401) {
        redirectToLogin();
        return;
      }
      if (!completeRes.ok) {
        let msg = "The upload could not be confirmed.";
        try { const b = await completeRes.json(); msg = b?.error || b?.message || msg; } catch { /* keep the fallback message above */ }
        throw new Error(msg);
      }
      const done = (await completeRes.json()) as { url: string };
      /* Held beside the box, not pasted into it: a URL in the textarea is a
         wall of characters where a thumbnail belongs. It travels with the
         message when Send is pressed. */
      setPending((list) => [
        ...list,
        { url: done.url, type: file.type, name: file.name || "Attachment" },
      ]);
      haptic("success");
      toast.success("Attached.");
    } catch (err) {
      haptic("error");
      /* A bare network failure arrives as a TypeError whose message is the
         browser's "Failed to fetch" — which tells the reader nothing they can
         act on. The fallback already tried the server; this is the honest
         sentence when both paths are unreachable. */
      toast.error(
        err instanceof TypeError
          ? "Couldn’t reach storage. Check your connection and try again."
          : err instanceof Error
            ? err.message
            : "The attachment did not go.",
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  if (missing) {
    return (
      <div className="flex min-h-[calc(100dvh-4rem)] flex-col">
        <div className="mx-auto flex w-full max-w-[1152px] flex-1 flex-col items-center justify-center px-5 py-16 text-center sm:px-6">
          <p className="text-body font-semibold leading-snug">This conversation isn’t on this account.</p>
          <p className="mt-2 max-w-[42ch] text-small leading-relaxed text-muted">
            The reference doesn’t match anything filed here.{" "}
            <Link href="/settings/help/support" className="text-accent underline underline-offset-2">
              Write to support again
            </Link>.
          </p>
        </div>
      </div>
    );
  }

  if (!thread) {
    if (failed) {
      return (
        <div className="flex min-h-[calc(100dvh-4rem)] flex-col">
          <div className="mx-auto flex w-full max-w-[1152px] flex-1 flex-col items-center justify-center px-5 py-16 sm:px-6">
            <p className="text-small text-danger">{failed}</p>
          </div>
        </div>
      );
    }

    /* The conversation's own shape, greyed out: bar, bubbles, composer. The
       page settles into place instead of jumping when the words arrive. */
    return (
      <div className="flex h-[calc(100dvh-4rem)] w-full flex-col overflow-hidden bg-bg" role="status" aria-busy="true" aria-live="polite">
        <span className="sr-only">Loading conversation…</span>
        <div className="border-b border-divider bg-bg/95">
          <div className="mx-auto flex w-full max-w-[1152px] items-center gap-3 px-5 py-3 sm:px-6">
            <div className="size-12 shrink-0 animate-pulse rounded-full bg-surface-2" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-[17px] w-[42%] animate-pulse rounded-md bg-surface-2" />
              <div className="h-[12px] w-[22%] animate-pulse rounded-md bg-surface-2" />
            </div>
            <div className="size-12 shrink-0 animate-pulse rounded-full bg-surface-2" />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden px-5 sm:px-6">
          <div className="mx-auto flex w-full max-w-[1152px] flex-col gap-3.5 py-6">
            {[58, 74, 42, 66, 34].map((width, index) => (
              <div key={index} className={cn("flex", index % 2 ? "justify-end" : "justify-start")}>
                <div
                  className="h-[46px] animate-pulse rounded-2xl bg-surface-2"
                  style={{ width: `${width}%` }}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="border-t border-divider px-5 pt-3.5 pb-[max(14px,env(safe-area-inset-bottom))] sm:px-6">
          <div className="mx-auto h-16 w-full max-w-[1152px] animate-pulse rounded-full bg-surface-2" />
        </div>
      </div>
    );
  }

  const closed = thread.status === "closed";
  const outgoing = composeMessage(draft, pending);
  const state = replyState(outgoing);
  const over = state === "over";
  const canSend = state === "ready" && !busy && !uploading;

  return (
    <div className="flex h-[calc(100dvh-4rem)] w-full flex-col overflow-hidden bg-bg text-callout">
      {/* The conversation's own bar — which thread this is, and the one action
          that ends it. Held to the same measure as the list and the messages. */}
      <div className="z-20 shrink-0 border-b border-divider bg-bg/95">
        <div className="mx-auto flex w-full max-w-[1152px] items-center gap-3 px-5 py-3 sm:px-6">
          <Link
            href="/support/threads"
            className="grid size-12 shrink-0 place-items-center rounded-full text-fg transition-colors hover:bg-hover active:bg-field-focus"
            aria-label="Back to conversations"
          >
            <ArrowLeft className="size-[24px]" aria-hidden />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-callout leading-snug font-semibold">{thread.subject || "Support"}</p>
            <p className="truncate text-footnote text-muted">
              {closed ? "Closed" : thread.waitingOn ? `Waiting on ${thread.waitingOn}` : "Open"}
            </p>
          </div>
          {!closed ? (
            <button
              type="button"
              onClick={close}
              disabled={busy}
              className="grid size-12 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-hover hover:text-fg active:opacity-60 disabled:opacity-50"
              aria-label="Close conversation"
            >
              <X className="size-[21px]" aria-hidden />
            </button>
          ) : null}
        </div>
      </div>

      {/* Chat area */}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, hsl(from var(--divider) h s l / 8%) 1px, transparent 0)",
          backgroundSize: "22px 22px",
        }}
      >
        <div className="mx-auto my-5 flex w-full max-w-[1152px] flex-col gap-2.5">
          {thread.messages.map((m, i) => {
            const prev = thread.messages[i - 1];
            const showDate = !prev || dayKey(prev.at) !== dayKey(m.at);
            return (
              <div key={m.id}>
                {showDate ? <DateLine date={m.at} /> : null}
                <Bubble message={m} mine={m.from === "account"} onOpen={setViewer} />
              </div>
            );
          })}
          {closed ? (
            <div className="my-3 flex justify-center">
              <span className="rounded-full bg-surface-2/90 px-4 py-1.5 text-footnote text-muted">
                This conversation is closed. Send a message to reopen it.
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Composer */}
      <div className="shrink-0 border-t border-divider bg-bg pt-3.5 pb-[max(14px,env(safe-area-inset-bottom))]">
        {pending.length > 0 ? (
          <div className="mx-auto flex w-full max-w-[1152px] flex-wrap gap-2 px-5 pb-3 sm:px-6">
            {pending.map((file) => (
              <span
                key={file.url}
                className="flex max-w-full items-center gap-2 rounded-xl border border-divider bg-surface-2 p-1.5 pr-2"
              >
                {file.type.startsWith("image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={file.url}
                    alt=""
                    className="size-11 shrink-0 rounded-lg object-cover"
                  />
                ) : (
                  <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-surface-3 text-caption2 font-semibold text-text-2">
                    {file.type === "application/pdf" ? "PDF" : "FILE"}
                  </span>
                )}
                <span className="max-w-[160px] truncate text-small text-text-2">{file.name}</span>
                <button
                  type="button"
                  onClick={() => setPending((list) => list.filter((p) => p.url !== file.url))}
                  className="grid size-7 shrink-0 place-items-center rounded-full text-callout leading-none text-muted hover:bg-hover hover:text-fg"
                  aria-label={`Remove ${file.name}`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        ) : null}
        <div className="mx-auto flex w-full max-w-[1152px] items-end gap-3 px-5 sm:px-6">
          <input
            ref={fileInputRef}
            type="file"
            accept={ATTACH_TYPES.join(",")}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void attachFile(f);
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading || busy}
            className="grid size-14 shrink-0 place-items-center rounded-full text-muted hover:bg-hover hover:text-fg disabled:opacity-50"
            aria-label="Attach"
          >
            {uploading ? <Loader2 className="size-[27px] animate-spin" /> : <AttachmentIcon className="size-[27px]" />}
          </button>
          <div className="flex min-h-[64px] flex-1 items-end rounded-[32px] border border-divider bg-surface-2 px-6 py-1.5 transition-colors focus-within:border-border-strong focus-within:bg-field-focus">
            <Textarea
              ref={textareaRef}
              id="reply"
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              placeholder={closed ? "Say something to reopen…" : "Message"}
              className="min-h-[38px] max-h-[200px] flex-1 resize-none border-0 bg-transparent px-0 py-2.5 text-subtitle leading-relaxed focus:border-0"
            />
          </div>
          <button
            type="button"
            onClick={send}
            disabled={!canSend}
            className={cn(
              "grid size-14 shrink-0 place-items-center rounded-full text-accent-fg transition",
              canSend ? "bg-accent hover:bg-accent-hover" : "bg-accent/30",
            )}
            aria-label="Send"
          >
            {busy ? <Loader2 className="size-[26px] animate-spin" /> : <Send className="size-[26px]" />}
          </button>
        </div>
        {thread.needsReauth ? (
          <p className="mx-auto mt-2 max-w-[1152px] px-5 text-footnote text-text-3 sm:px-6">
            Signed in over an hour ago — answering asks who you are first.
          </p>
        ) : null}
        {over ? (
          <p className="mx-auto mt-1 max-w-[1152px] px-5 text-small text-danger sm:px-6">
            {outgoing.length - MAX_REPLY} over the limit
          </p>
        ) : null}
      </div>

      {reauthDialog}
      {viewer ? (
        <AttachmentViewer attachment={viewer} onClose={() => setViewer(null)} />
      ) : null}
    </div>
  );
}

function dayKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function DateLine({ date }: { date: string }) {
  const d = new Date(date);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  let label: string;
  if (dayKey(date) === dayKey(today.toISOString())) label = "Today";
  else if (dayKey(date) === dayKey(yesterday.toISOString())) label = "Yesterday";
  else label = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

  return (
    <div className="my-6 flex items-center gap-3">
      <span className="h-px flex-1 bg-divider/50" />
      <span className="rounded-full bg-surface-2/80 px-3.5 py-1 text-footnote font-medium text-muted">
        {label}
      </span>
      <span className="h-px flex-1 bg-divider/50" />
    </div>
  );
}

function Bubble({
  message,
  mine,
  onOpen,
}: {
  message: ThreadMessage;
  mine: boolean;
  onOpen: (attachment: MessageAttachment) => void;
}) {
  const time = new Date(message.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

  if (message.from === "system") {
    return (
      <div className="my-2 flex justify-center">
        <span className="rounded-full bg-surface-2/85 px-4 py-1.5 text-footnote text-muted">
          {message.kind.includes("close") ? "Thread closed" : "Thread updated"}
        </span>
      </div>
    );
  }

  const parts = messageParts(message.text);

  return (
    <div className={cn("flex w-full flex-col gap-1.5", mine ? "items-end" : "items-start")}>
      {parts.map((part, index) =>
        part.kind === "file" ? (
          <div
            key={`file-${index}`}
            className={cn(
              /* One width for every file bubble, whatever the picture's own
                 shape — thumbnails that each pick their own size are what made
                 the column look broken. */
              "relative w-[min(78vw,320px)] max-w-[82%] overflow-hidden rounded-2xl",
              part.attachment.kind === "image" ? "p-0" : "p-1.5",
              mine ? "bg-accent text-accent-fg rounded-br-md" : "bg-surface text-fg rounded-bl-md",
            )}
          >
            <AttachmentView
              attachment={part.attachment}
              mine={mine}
              onOpen={() => onOpen(part.attachment)}
            />
            {part.attachment.kind === "image" ? (
              <span className="pointer-events-none absolute right-1.5 bottom-1.5 rounded-full bg-black/55 px-2 py-[3px] text-[10.5px] leading-none font-medium text-white/95">
                {time}
              </span>
            ) : (
              <div
                className={cn(
                  "flex justify-end px-1.5 pt-1 pb-0.5 text-[11.5px] leading-none",
                  mine ? "text-accent-fg/75" : "text-muted",
                )}
              >
                {time}
              </div>
            )}
          </div>
        ) : (
          <div
            key={`text-${index}`}
            className={cn(
              "max-w-[82%] rounded-2xl px-[18px] py-2.5 text-body leading-[1.45]",
              mine
                ? "bg-accent text-accent-fg rounded-br-md"
                : "bg-surface text-fg rounded-bl-md",
            )}
          >
            <div className="whitespace-pre-wrap break-words">{part.text}</div>
            <div
              className={cn(
                "mt-1 text-[11.5px] leading-none",
                mine ? "text-accent-fg/75" : "text-muted",
              )}
            >
              {time}
            </div>
          </div>
        ),
      )}
    </div>
  );
}

/** The picture, the player, the file — each its own thing. Tapping one opens
 *  the viewer over the conversation; nothing here sends the reader to another
 *  page. */
function AttachmentView({
  attachment,
  mine,
  onOpen,
}: {
  attachment: MessageAttachment;
  mine: boolean;
  onOpen: () => void;
}) {
  const { url, kind, ext } = attachment;

  if (kind === "image") {
    return (
      <button
        type="button"
        onClick={onOpen}
        className="block w-full bg-black/15"
        aria-label="Open image"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {/* One frame for every picture, whatever it was uploaded at: a 40px
            sticker and a 2000px screenshot both fill the same 4:5 plate, so
            the column never looks like it was built out of leftovers. */}
        <img
          src={url}
          alt="Attachment"
          loading="lazy"
          decoding="async"
          className="block aspect-[4/5] w-full object-cover"
        />
      </button>
    );
  }

  if (kind === "video") {
    return (
      <video
        src={url}
        controls
        playsInline
        preload="metadata"
        className="block aspect-video w-full rounded-[14px] bg-black/40 object-cover"
      />
    );
  }

  if (kind === "audio") {
    return <audio src={url} controls preload="metadata" className="w-full px-1 py-1" />;
  }

  /* Anything else — ZIP, DOCX, CSV, a type this app has no viewer for — keeps
     its own identity and offers the original, instead of pretending to be a
     PDF. */
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "flex w-full items-center gap-3 rounded-[14px] px-2.5 py-2.5 text-left",
        mine ? "bg-black/15" : "bg-surface-2",
      )}
    >
      <span
        className={cn(
          "grid size-11 shrink-0 place-items-center rounded-lg text-[10.5px] font-semibold tracking-[0.04em]",
          mine ? "bg-black/20 text-accent-fg" : "bg-surface-3 text-text-2",
        )}
      >
        {ext}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-subhead font-medium">{ext} file</span>
        <span className={cn("block truncate text-caption1", mine ? "text-accent-fg/70" : "text-muted")}>
          Attachment
        </span>
      </span>
      <span
        className={cn(
          "shrink-0 rounded-full px-3 py-1.5 text-caption1 font-semibold",
          mine ? "bg-white/20 text-accent-fg" : "bg-surface-3 text-fg",
        )}
      >
        Original
      </span>
    </button>
  );
}

/** The attachment itself, over the conversation. One surface for every kind:
 *  a photo to look at, a PDF to read, a video to watch — with the original
 *  one tap away for anything the reader would rather download. */
function AttachmentViewer({
  attachment,
  onClose,
}: {
  attachment: MessageAttachment;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Attachment"
      className="fixed inset-0 z-[120] flex flex-col bg-black/92 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 text-white">
        <span className="text-footnote tracking-[0.08em] uppercase text-white/60">
          {attachment.kind === "document"
            ? `${attachment.ext} file`
            : attachment.kind === "video"
              ? "Video"
              : attachment.kind === "audio"
                ? "Audio"
                : "Photo"}
        </span>
        <div className="flex items-center gap-2">
          <a
            href={attachment.url}
            target="_blank"
            rel="noreferrer"
            onClick={(event) => event.stopPropagation()}
            className="rounded-full bg-white/12 px-3.5 py-2 text-caption1 font-medium text-white transition-colors hover:bg-white/20"
          >
            Open original
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-10 place-items-center rounded-full bg-white/12 text-[20px] leading-none text-white transition-colors hover:bg-white/20"
          >
            ×
          </button>
        </div>
      </div>
      {/* Tapping anywhere that is not the attachment itself dismisses the
          viewer — the backdrop is the close button. */}
      <div className="flex min-h-0 flex-1 cursor-zoom-out items-center justify-center p-4 pt-0" onClick={onClose}>
        {attachment.kind === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={attachment.url}
            alt="Attachment"
            onClick={(event) => event.stopPropagation()}
            className="h-auto max-h-[calc(100dvh-88px)] w-auto max-w-full cursor-default rounded-xl object-contain"
          />
        ) : null}
        {attachment.kind === "video" ? (
          <video
            src={attachment.url}
            controls
            autoPlay
            playsInline
            onClick={(event) => event.stopPropagation()}
            className="max-h-[calc(100dvh-88px)] max-w-full rounded-xl"
          />
        ) : null}
        {attachment.kind === "audio" ? (
          <audio
            src={attachment.url}
            controls
            autoPlay
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-[460px]"
          />
        ) : null}
        {attachment.kind === "document" && attachment.ext === "PDF" ? (
          /* A PDF is the one document the browser can draw for us, once the
             bytes come back through this origin. */
          <div
            onClick={(event) => event.stopPropagation()}
            className="flex h-[calc(100dvh-104px)] w-full max-w-[900px] cursor-default flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-card)]"
          >
            <div className="flex shrink-0 items-center gap-3 border-b border-divider px-4 py-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-caption2 font-semibold text-text-2">
                PDF
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-callout font-semibold">Support attachment</p>
                <p className="text-footnote text-muted">PDF document</p>
              </div>
              <a
                href={attachment.url}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 rounded-full border border-border px-3.5 py-2 text-caption1 font-medium text-muted transition-colors hover:bg-hover hover:text-fg"
              >
                Open original
              </a>
            </div>
            <iframe
              src={`/api/media/view?src=${encodeURIComponent(attachment.url)}`}
              title="PDF attachment"
              className="min-h-0 w-full flex-1 border-0 bg-white"
            />
          </div>
        ) : null}
        {attachment.kind === "document" && attachment.ext !== "PDF" ? (
          <div
            onClick={(event) => event.stopPropagation()}
            className="flex w-full max-w-[420px] cursor-default flex-col items-center rounded-3xl border border-border bg-card px-7 py-8 text-center shadow-[var(--shadow-card)]"
          >
            <span className="grid size-16 place-items-center rounded-2xl border border-border bg-surface-2 text-callout font-semibold tracking-[0.04em] text-text-2">
              {attachment.ext}
            </span>
            <p className="mt-4 text-title3 font-semibold tracking-[-0.02em]">{attachment.ext} file</p>
            <p className="mt-1.5 text-footnote leading-relaxed text-muted">
              This file type can’t be shown inside the app. The original opens in its own viewer.
            </p>
            <a
              href={attachment.url}
              target="_blank"
              rel="noreferrer"
              className="mt-5 w-full rounded-full bg-accent px-5 py-2.5 text-callout font-semibold text-accent-fg transition-opacity hover:opacity-90"
            >
              Open original
            </a>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function AttachmentIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
    </svg>
  );
}


