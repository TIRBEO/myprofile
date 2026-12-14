"use client";

import { useEffect, useRef, useState } from "react";
import { Helper, LIVE, ROW, SectionTitle, SettingsPage, SUB, TITLE } from "@/components/settings-shell";
import { RealtimeCall, RealtimeCallError, realtimeAvailable } from "@/lib/realtime";

/* ═══════════════════════════════════════════════════════════════════
   Calls — connection test

   This screen proves the Cloudflare Realtime path end to end: it opens a
   session, sends the camera and microphone, and plays the same tracks back.
   If both videos show a picture, calls will work for this account and this
   network; if the remote one stays dark, TURN is the part to look at.

   The app API token is never in this page. Every step asks the server, which
   owns the token (see lib/realtime.ts).
   ═══════════════════════════════════════════════════════════════════ */

type State = "idle" | "starting" | "live" | "error";

export default function CallsPage() {
  const [state, setState] = useState<State>("idle");
  const [message, setMessage] = useState("");
  const [available, setAvailable] = useState<boolean | null>(null);

  const callRef = useRef<RealtimeCall | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const localRef = useRef<HTMLVideoElement | null>(null);
  const remoteRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    let live = true;
    void realtimeAvailable().then((ok) => {
      if (live) setAvailable(ok);
    });
    return () => {
      live = false;
      stop();
    };
  }, []);

  function stop() {
    callRef.current?.close();
    callRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (localRef.current) localRef.current.srcObject = null;
    if (remoteRef.current) remoteRef.current.srcObject = null;
  }

  async function start() {
    setState("starting");
    setMessage("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new RealtimeCallError("This browser cannot use the camera or microphone.");
      }

      const call = await RealtimeCall.start();
      callRef.current = call;

      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      if (localRef.current) localRef.current.srcObject = stream;

      await call.publish(stream);
      const remote = await call.pull();
      if (remoteRef.current) {
        remoteRef.current.srcObject = remote;
        void remoteRef.current.play().catch(() => {});
      }

      setState("live");
      setMessage("The remote video shows your own stream, coming back through Cloudflare.");
    } catch (err: any) {
      stop();
      setState("error");
      const name = err?.name;
      setMessage(
        name === "NotAllowedError"
          ? "The browser blocked the camera or microphone. Allow them, then try again."
          : name === "NotFoundError"
            ? "No camera or microphone was found on this device."
            : err?.message || "The test call could not start.",
      );
    }
  }

  return (
    <SettingsPage title="Calls" crumb="Calls">
      <SectionTitle>Connection test</SectionTitle>
      <p className={SUB}>
        Sends your camera and microphone to Cloudflare's relay, then plays the same
        stream back. Nothing is recorded.
      </p>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <span className="mb-1 block text-subhead text-text-3">This device</span>
          <video
            ref={localRef}
            autoPlay
            muted
            playsInline
            className="aspect-video w-full rounded-xl bg-black object-cover"
          />
        </div>
        <div>
          <span className="mb-1 block text-subhead text-text-3">Coming back</span>
          <video
            ref={remoteRef}
            autoPlay
            playsInline
            className="aspect-video w-full rounded-xl bg-black object-cover"
          />
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-border bg-card">
        <button
          type="button"
          className={`${ROW} ${LIVE} disabled:opacity-50`}
          onClick={state === "live" ? () => { stop(); setState("idle"); setMessage(""); } : start}
          disabled={state === "starting" || available === false}
        >
          <span className={TITLE}>
            {state === "starting" ? "Starting…" : state === "live" ? "End the test" : "Start the test"}
          </span>
        </button>
      </div>

      {available === false && (
        <Helper>
          Calls are not set up on the server yet. Add REALTIMEKIT_APP_ID and
          REALTIMEKIT_API_TOKEN to the API environment.
        </Helper>
      )}

      {message && <Helper>{message}</Helper>}
    </SettingsPage>
  );
}
