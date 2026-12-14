/**
 * The same-origin bridge to the account service (the "brain").
 *
 * The settings screens run on this app's origin, but the data behind them
 * lives on the brain, which owns every write (audit events, notifications,
 * cache busts). Rather than hand-write a route per domain, one catch-all
 * forwards the browser's own session cookie to the matching brain endpoint
 * and relays the answer back. Because it only ever carries *this caller's*
 * cookie to *their own* account, it grants no privilege the browser didn't
 * already have — it just avoids a cross-origin hop (and its CORS + cookie
 * scoping) between two services the user is signed into as one session.
 *
 * Deliberately narrow: only the prefixes a settings screen needs are allowed,
 * so this can't be pointed at the brain's admin surface. `/api/profile` is the
 * one locally-served exception — the richer direct read (Redis/DB + ETag)
 * delegated to from here, so the API surface stays one function.
 */

import { NextResponse } from "next/server";
import { loadConfig } from "@/bridge/config";
import { refuseCrossSiteWrite } from "@/lib/same-origin";

export const dynamic = "force-dynamic";

/** Brain path prefixes this bridge will forward to. */
const ALLOWED = new Set([
  "settings",
  "media",
  "preferences",
  "notifications",
  "security",
  "support",
  "user",
  "content",
  // The OAuth links on the account, and what the login ledger says about them.
  "integrations",
  // When each privacy choice was changed — the history page reads it back.
  "consent-history",
  // "Was this helpful?" on a help article.
  "feedback",
  // Call setup: config, ICE credentials, and the Realtime session calls. The
  // app API token stays on the brain; the browser only ever sees these routes.
  "webrtc",
]);

/** `auth/*` as a prefix would open the brain's whole signing-in surface —
    login, signup, password reset — to this origin, which needs none of it.
    It needs exactly one thing: the identity proof a sensitive action asks for
    before it runs. So the two re-authentication endpoints are named, not the
    prefix. */
const ALLOWED_AUTH = new Set([
  "reauth/verify",
  "reauth/send-code",
  // "This wasn't me" / "This was me" on a sign-in the account flagged.
  "suspicious-login/confirm",
  "suspicious-login/deny",
]);

/** The same reasoning for `users/*`: on the brain that prefix is the
    read-an-account surface, and this shell needs precisely one row out of it
    — the account's own record of the way back from a closed state, which is
    what the one-time welcome screen reads. Named, not opened. */
const ALLOWED_USERS = new Set([
  "welcome-back",
  "welcome-back/ack",
]);

function permitted(slug: string[]): boolean {
  if (slug[0] === "profile") {
    // /api/profile is served locally; /api/profile/check-username is the
    // brain's availability probe, forwarded so the edit-profile screen can
    // check a username without leaving this origin.
    return slug.length === 1 || (slug.length === 2 && slug[1] === "check-username");
  }
  if (slug[0] === "auth") return ALLOWED_AUTH.has(slug.slice(1).join("/"));
  if (slug[0] === "users") return ALLOWED_USERS.has(slug.slice(1).join("/"));
  return ALLOWED.has(slug[0]);
}

function isBinaryContentType(value: string | null): boolean {
  if (!value) return false;
  const type = value.split(";")[0].trim().toLowerCase();
  return (
    type.startsWith("image/") ||
    type.startsWith("video/") ||
    type.startsWith("audio/") ||
    type === "application/pdf" ||
    type === "application/octet-stream" ||
    type === "application/zip"
  );
}

function notFound() {
  return NextResponse.json(
    { error: "No such settings endpoint.", code: "not_found" },
    { status: 404 },
  );
}

/** Values collected from a browser and about to be put on another request:
    CR/LF would be header injection and any other control character makes
    fetch throw, so they are stripped and the length capped — same rules the
    profile bridge applies to its own `x-origin-*` set. */
function safeHeaderOriginValue(value: string | null): string | null {
  if (!value) return null;
  const printable = value.replace(/[^\x20-\x7e]/g, "").trim();
  if (!printable) return null;
  return printable.length > 300 ? printable.slice(0, 300) : printable;
}

async function forward(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const slug = (path ?? []).filter(Boolean);
  if (slug.length === 0 || !permitted(slug)) return notFound();

  // Writes only leave this origin when this app's own screens asked for them.
  if (request.method !== "GET" && request.method !== "HEAD") {
    const refusal = refuseCrossSiteWrite(request);
    if (refusal) return refusal;
  }

  /* /api/profile is served locally (direct Redis/DB read + token write, ETag
     304s), not forwarded to the brain — it lives in this module so the whole
     API surface stays one serverless function (Hobby plan counts functions
     per region against a low cap). */
  if (slug.length === 1 && slug[0] === "profile") {
    const { profileGET, profilePATCH, profilePUT } = await import("../../../bridge/profile-route");
    switch (request.method) {
      case "GET":
      case "HEAD":
        return profileGET(request);
      case "PATCH":
        return profilePATCH(request);
      case "PUT":
        return profilePUT(request);
      default:
        return notFound();
    }
  }

  /* This door carries the caller's own cookie; the internal token is a bonus,
     not a requirement. Loading it with the token required made a blank local
     secret answer every proxied call with a 500 before the brain ever saw it. */
  const config = loadConfig({ requireToken: false });
  const target = new URL(`${config.mainApiBaseUrl}/api/${slug.join("/")}`);
  // Carry the query string straight through (?key=…, ?limit=… etc).
  new URL(request.url).searchParams.forEach((value: string, key: string) =>
    target.searchParams.set(key, value),
  );

  const headers: Record<string, string> = { accept: "application/json" };
  const cookie = request.headers.get("cookie");
  if (cookie) headers.cookie = cookie;
  const contentType = request.headers.get("content-type");
  if (contentType) headers["content-type"] = contentType;
  // The brain requires a double-submit CSRF token on every cookie-authed write
  // (POST/PATCH/PUT/DELETE): the X-CSRF-Token header must match the __csrf
  // cookie. Both ride the same origin here, so forward the header through too —
  // otherwise every settings write would 403 while reads work fine.
  const csrf = request.headers.get("x-csrf-token");
  if (csrf) headers["x-csrf-token"] = csrf;
  /* The upload fallback names its authorization in a header, and the brain
     cannot guess it. Forwarded exactly like the CSRF token beside it — this is
     the caller's own upload id, nothing another account could use. */
  const uploadId = request.headers.get("x-upload-id");
  if (uploadId) headers["x-upload-id"] = uploadId;
  // A WebAuthn ceremony verifies the origin *inside* the authenticator's
  // signed answer against the origin the account was told to expect. Without
  // this header the brain can only guess from its own host, and the guess is
  // wrong for every page served from this origin — so registration would fail
  // for reasons the owner can't act on.
  const origin = request.headers.get("origin");
  if (origin) headers.origin = origin;
  /* The brain writes a row for every change it accepts, and that row is
     supposed to say which machine made it and where that machine was. From
     its own side the brain only sees this service asking, so the two headers
     that carry the reader's answer have to come along — otherwise the history
     page records that something changed and nothing about who changed it. */
  const agent = request.headers.get("user-agent");
  if (agent) headers["user-agent"] = agent;
  /* The visitor's address, from whichever header the front door used: Vercel's
     edge names it in `x-forwarded-for`, a Cloudflare tunnel in
     `cf-connecting-ip`, a plain proxy in `x-real-ip`. With none of them the
     request reached this server over a bare socket (a dev box on a public
     address) and the address is genuinely unknowable here — so nothing is
     sent, and the account records no address rather than inventing this
     machine's. */
  const clientIp =
    request.headers.get("x-forwarded-for") ||
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-real-ip") ||
    "";
  if (clientIp) headers["x-forwarded-for"] = clientIp;
  /* But the GeoIP headers must NOT be forwarded as `x-vercel-ip-*`: Vercel's
     edge overwrites those on every hop, so by the time the brain reads them
     they name this service's datacentre, not the person's phone. The browser's
     real facts travel as the `x-origin-*` set beside the shared service token —
     the same contract the profile bridge already uses for its own writes — and
     the brain believes that set only from a caller holding the token. */
  if (config.internalToken) headers["x-internal-token"] = config.internalToken;
  const originFrom: [string, string][] = [
    ["x-vercel-ip-city", "x-origin-city"],
    ["x-vercel-ip-country", "x-origin-country"],
    ["x-vercel-ip-latitude", "x-origin-lat"],
    ["x-vercel-ip-longitude", "x-origin-lng"],
  ];
  for (const [from, to] of originFrom) {
    const value = safeHeaderOriginValue(request.headers.get(from));
    if (value) headers[to] = value;
  }
  /* A Cloudflare-fronted deployment names no city — only the country, in
     `cf-ipcountry` — and that is still the browser's own fact, so it rides
     along when Vercel's richer answer was absent. */
  if (!headers["x-origin-country"]) {
    const cfCountry = safeHeaderOriginValue(request.headers.get("cf-ipcountry"));
    if (cfCountry) headers["x-origin-country"] = cfCountry;
  }
  // The client at the head of the chain — the rest of it is hops, including this one.
  const headIp = (clientIp || "").split(",")[0]?.trim();
  if (headIp) headers["x-origin-ip"] = headIp;
  if (agent) {
    const safeAgent = safeHeaderOriginValue(agent);
    if (safeAgent) headers["x-origin-user-agent"] = safeAgent;
  }

  /* JSON travels as text so the brain sees exactly what the screen wrote. A
     file does not: decoding a JPEG or a PDF as UTF-8 replaces every invalid
     byte and the object that lands in storage is corrupt — and the upload
     fallback (`/api/media/uploads/upload`) posts the raw bytes through this
     same door. Those content types are read as bytes instead. */
  let body: BodyInit | undefined;
  if (request.method !== "GET" && request.method !== "HEAD") {
    body = isBinaryContentType(request.headers.get("content-type")) ? await request.arrayBuffer() : await request.text();
  }

  const controller = new AbortController();
  const budget =
    request.method === "GET" || request.method === "HEAD" ? config.readTimeoutMs : config.timeoutMs;
  const timer = setTimeout(() => controller.abort(), budget);
  try {
    const upstream = await fetch(target, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      signal: controller.signal,
    });
    const text = await upstream.text();
    return new NextResponse(text, {
      status: upstream.status,
      headers: {
        "content-type":
          upstream.headers.get("content-type") ?? "application/json",
        "cache-control": "no-store",
      },
    });
  } catch {
    // Timed out or unreachable: the brain may not have applied the write, so
    // say "unavailable", not "failed" — the client treats them differently.
    return NextResponse.json(
      { error: "The account service is not answering right now.", code: "upstream_unavailable", retrySafe: false },
      { status: 502 },
    );
  } finally {
    clearTimeout(timer);
  }
}

export const GET = forward;
export const POST = forward;
export const PATCH = forward;
export const PUT = forward;
export const DELETE = forward;
