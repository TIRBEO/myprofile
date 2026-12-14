"use client";

/* ═══════════════════════════════════════════════════════════════════
   Cloudflare Realtime call, from the browser

   The browser talks to Cloudflare directly for media, but every control
   message goes through this app's own routes, because the app API token must
   never be in the page. So:

     1. GET  /api/webrtc/config            → is a call possible
     2. POST /api/webrtc/ice               → short-lived TURN credentials
     3. POST /api/webrtc/session           → session id + Cloudflare's answer
     4. POST /api/webrtc/session/{id}/tracks      → send tracks
        POST /api/webrtc/session/{id}/tracks      → pull tracks
        PUT  /api/webrtc/session/{id}/renegotiate → answer when asked

   Usage (echo test):
     const call = await RealtimeCall.start();
     await call.publish(await navigator.mediaDevices.getUserMedia({video:true,audio:true}));
     const remote = await call.pull();     // same tracks, coming back
     videoEl.srcObject = remote;
     call.close();
   ═══════════════════════════════════════════════════════════════════ */

import { ApiError, apiJson } from "./api";

export type TrackRef =
  | { location: "local"; mid: string; trackName: string }
  | { location: "remote"; sessionId: string; trackName: string };

export type PublishedTrack = { trackName: string; mid: string; kind: string };

export class RealtimeCallError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.name = "RealtimeCallError";
    this.status = status;
  }
}

/* Every call rides lib/api, so the CSRF header the brain demands on writes is
   attached here too — a hand-written fetch would 403 on every POST. */
async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await apiJson<T>(path, {
      ...init,
      headers: {
        "content-type": "application/json",
        ...((init.headers as Record<string, string> | undefined) || {}),
      },
    });
  } catch (err) {
    if (err instanceof ApiError) throw new RealtimeCallError(err.message, err.status);
    throw new RealtimeCallError(`The server could not be reached: ${String(err)}`);
  }
}

/** True when the server has a Realtime app configured. */
export async function realtimeAvailable(): Promise<boolean> {
  try {
    const cfg = await api<{ enabled?: boolean }>("/api/webrtc/config");
    return cfg.enabled === true;
  } catch {
    return false;
  }
}

/** TURN credentials, with a plain STUN fallback if minting is unavailable:
    a call still connects on most networks without TURN. */
async function iceServers(): Promise<RTCIceServer[]> {
  try {
    const minted = await api<{ iceServers?: RTCIceServer[] }>("/api/webrtc/ice", {
      method: "POST",
      body: JSON.stringify({ ttl: 3600 }),
    });
    if (minted?.iceServers?.length) return minted.iceServers;
  } catch {
    /* fall through to STUN */
  }
  return [{ urls: "stun:stun.cloudflare.com:3478" }];
}

export class RealtimeCall {
  readonly pc: RTCPeerConnection;
  private sessionId: string;
  private closed = false;

  private constructor(pc: RTCPeerConnection, sessionId: string) {
    this.pc = pc;
    this.sessionId = sessionId;
  }

  /** Open a session. The first offer must already carry one track, so a call
      without media is not possible — that is a Cloudflare rule, not ours. */
  static async start(options: { fixedAudio?: boolean } = {}): Promise<RealtimeCall> {
    if (typeof window === "undefined" || typeof RTCPeerConnection === "undefined") {
      throw new RealtimeCallError("This browser cannot make calls.");
    }

    const pc = new RTCPeerConnection({
      iceServers: await iceServers(),
      bundlePolicy: "max-bundle",
    });

    // A recvonly audio transceiver in the first offer keeps the session valid
    // even before the user grants camera access.
    if (options.fixedAudio !== false) {
      try {
        pc.addTransceiver("audio", { direction: "recvonly" });
      } catch {
        /* older browsers: the first publish() will carry the offer instead */
      }
    }

    await pc.setLocalDescription(await pc.createOffer());
    const created = await api<{ sessionId: string; sessionDescription: RTCSessionDescriptionInit }>(
      "/api/webrtc/session",
      { method: "POST", body: JSON.stringify({ sdp: pc.localDescription?.sdp || "" }) },
    );
    await pc.setRemoteDescription(created.sessionDescription);

    return new RealtimeCall(pc, created.sessionId);
  }

  /** The id Cloudflare gave this session. Another participant needs it to
      pull what we send. */
  get id(): string {
    return this.sessionId;
  }

  /** Share a local stream. Returns the names Cloudflare knows these tracks by. */
  async publish(stream: MediaStream): Promise<PublishedTrack[]> {
    const transceivers = stream.getTracks().map((track) =>
      this.pc.addTransceiver(track, { direction: "sendonly" }),
    );

    await this.pc.setLocalDescription(await this.pc.createOffer());
    const local: TrackRef[] = transceivers
      .filter((t): t is RTCRtpTransceiver & { mid: string } => typeof t.mid === "string")
      .map((t) => ({
        location: "local",
        mid: t.mid,
        trackName: t.sender.track?.id || `${t.sender.track?.kind}-${t.mid}`,
      }));

    const result = await api<{ sessionDescription?: RTCSessionDescriptionInit }>(
      `/api/webrtc/session/${this.sessionId}/tracks`,
      { method: "POST", body: JSON.stringify({ tracks: local, sdp: this.pc.localDescription?.sdp }) },
    );
    if (result.sessionDescription) {
      await this.pc.setRemoteDescription(result.sessionDescription);
    }

    return transceivers.map((t) => ({
      trackName: t.sender.track?.id || `${t.sender.track?.kind}-${t.mid}`,
      mid: t.mid || "",
      kind: t.sender.track?.kind || "unknown",
    }));
  }

  /** Pull tracks back from this call (echo) or from one other session
      (a peer). Resolves with the stream once the tracks arrive. */
  async pull(from: { sessionId?: string; trackNames?: string[] } = {}): Promise<MediaStream> {
    const sourceSession = from.sessionId || this.sessionId;
    const trackNames =
      from.trackNames ||
      this.pc
        .getTransceivers()
        .map((t) => t.sender.track?.id)
        .filter((id): id is string => !!id);

    if (trackNames.length === 0) {
      throw new RealtimeCallError("There is nothing to pull yet.");
    }

    const stream = new MediaStream();
    const wanted = new Set(trackNames);
    const arrived = new Promise<MediaStream>((resolve) => {
      const done = () => {
        if (stream.getTracks().length >= wanted.size) resolve(stream);
      };
      this.pc.ontrack = (event) => {
        stream.addTrack(event.track);
        done();
      };
      // Track events can fire before ontrack is assigned; check the receivers.
      for (const receiver of this.pc.getReceivers()) {
        if (receiver.track && receiver.track.readyState !== "ended") {
          stream.addTrack(receiver.track);
        }
      }
      done();
    });

    const result = await api<{
      sessionDescription?: RTCSessionDescriptionInit;
      requiresImmediateRenegotiation?: boolean;
    }>(`/api/webrtc/session/${this.sessionId}/tracks`, {
      method: "POST",
      body: JSON.stringify({
        tracks: trackNames.map((trackName) => ({
          location: "remote",
          sessionId: sourceSession,
          trackName,
        })),
      }),
    });

    if (result.requiresImmediateRenegotiation && result.sessionDescription) {
      if (result.sessionDescription.type === "offer") {
        await this.pc.setRemoteDescription(result.sessionDescription);
        await this.pc.setLocalDescription(await this.pc.createAnswer());
        await api(`/api/webrtc/session/${this.sessionId}/renegotiate`, {
          method: "PUT",
          body: JSON.stringify({ sdp: this.pc.localDescription?.sdp || "" }),
        });
      } else {
        await this.pc.setRemoteDescription(result.sessionDescription);
      }
    }

    // Do not sit forever if the browser never delivers the tracks.
    return Promise.race([
      arrived,
      new Promise<MediaStream>((_, reject) =>
        setTimeout(() => reject(new RealtimeCallError("The other side did not send media.")), 15_000),
      ),
    ]);
  }

  /** End the call and release the camera and microphone. */
  close(): void {
    if (this.closed) return;
    this.closed = true;
    try {
      for (const sender of this.pc.getSenders()) sender.track?.stop();
      this.pc.close();
    } catch {
      /* already closed */
    }
  }
}
