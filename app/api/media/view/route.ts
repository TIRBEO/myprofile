/* ═══════════════════════════════════════════════════════════════════
   Serves one attachment from the same origin.

   A bucket URL cannot be drawn inside this app: browsers refuse to frame a
   document from another site, and the bucket sets no CORS rule to read it
   with fetch either. So the bytes are pulled here, on the server, and handed
   back from our own origin — which the PDF viewer and the CSP both accept.

   Only public media hosts are fetched. The URL is never interpolated into a
   request to anything else, so this cannot be turned into a general proxy.
   ═══════════════════════════════════════════════════════════════════ */

import { NextRequest } from "next/server";

const ALLOWED_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
]);

function allowedHost(hostname: string): boolean {
  if (/^[a-z0-9-]+\.r2\.dev$/i.test(hostname)) return true;
  const configured = process.env.R2_PUBLIC_URL || process.env.NEXT_PUBLIC_R2_PUBLIC_URL;
  if (!configured) return false;
  try {
    return new URL(configured).hostname === hostname;
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("src");
  if (!raw) return new Response("Missing src", { status: 400 });

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return new Response("Bad src", { status: 400 });
  }
  if (url.protocol !== "https:" || !allowedHost(url.hostname)) {
    return new Response("Not allowed", { status: 403 });
  }

  const upstream = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  if (!upstream || !upstream.ok || !upstream.body) {
    return new Response("Attachment unavailable", { status: 502 });
  }

  const type = (upstream.headers.get("content-type") || "application/pdf").split(";")[0].trim();

  /* Buffered, not streamed: Chrome's PDF viewer refuses a chunked response and
     shows a broken-page icon instead. The length header is what it needs, and
     it is also what lets the viewer ask for ranges. */
  const bytes = await upstream.arrayBuffer();

  return new Response(bytes, {
    headers: {
      "content-type": ALLOWED_TYPES.has(type) ? type : "application/octet-stream",
      "content-disposition": "inline",
      "content-length": String(bytes.byteLength),
      "accept-ranges": "none",
      "cache-control": "private, max-age=300",
      "x-content-type-options": "nosniff",
      /* This app forbids framing everywhere else; here, the document is meant
         to be drawn inside its own viewer, so only this origin may frame it. */
      "x-frame-options": "SAMEORIGIN",
      "content-security-policy": "frame-ancestors 'self'",
    },
  });
}
