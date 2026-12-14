import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { resolveIdentity } from "@/bridge/instance";
import { getPool } from "@/bridge/db";

export const dynamic = "force-dynamic";


export async function POST(request: Request): Promise<NextResponse> {
  if (process.env.NODE_ENV !== "development") {
    return new NextResponse(null, { status: 404 });
  }

  const identity = await resolveIdentity(request.headers);
  if (!identity) {
    return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  }

  let body: { subject?: string; message?: string } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    // No readable JSON body — fall through with {}.
  }

  const subject = typeof body.subject === "string" && body.subject.trim()
    ? body.subject.trim().slice(0, 200)
    : "Support request";
  const message = typeof body.message === "string" ? body.message.slice(0, 500) : "Hello support team.";

  
  const hex = randomBytes(8).toString("hex");
  const refCode = `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}`;

  const pool = await getPool();
  const client = await pool.connect();
  try {
    const { rows } = await client.query(
      `INSERT INTO "public".activity_events
         (user_id, kind, title, detail, severity, metadata, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, now())
       RETURNING id, created_at`,
      [
        identity.userId,
        "support.request",
        subject,
        message,
        "info",
        JSON.stringify({ refCode, subject, channel: "in-app" }),
      ],
    );
    const row = rows[0];
    return NextResponse.json({
      ok: true,
      refCode,
      id: row.id,
      createdAt: row.created_at,
      url: `/support/thread/${encodeURIComponent(refCode)}`,
    });
  } finally {
    client.release();
  }
}
