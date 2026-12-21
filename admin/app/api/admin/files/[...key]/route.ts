import { getR2 } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ key: string[] }> }
) {
  const { key: keyParts } = await context.params;
  const key = (keyParts || []).join("/");
  if (!key) {
    return NextResponse.json({ error: "File key is required" }, { status: 400 });
  }

  // 1. Try Cloudflare R2 Binding (Production / OpenNext)
  try {
    const bucket = await getR2();
    const obj = await bucket.get(key);
    if (obj) {
      const buf = await obj.arrayBuffer();
      return new NextResponse(buf, {
        status: 200,
        headers: {
          "Content-Type": obj.httpMetadata?.contentType || "application/octet-stream",
          "Cache-Control": "private, max-age=300",
        },
      });
    }
  } catch {}

  // 2. Fallback to local Portal Wrangler dev server (/cdn/*)
  try {
    const portalUrl = process.env.PORTAL_ORIGIN || "http://127.0.0.1:8787";
    const res = await fetch(`${portalUrl}/cdn/${key}`);
    if (res.ok) {
      const buf = await res.arrayBuffer();
      return new NextResponse(buf, {
        status: 200,
        headers: {
          "Content-Type": res.headers.get("content-type") || "application/octet-stream",
          "Cache-Control": "private, max-age=60",
        },
      });
    }
  } catch {}

  return NextResponse.json({ error: "File not found in R2 or local portal" }, { status: 404 });
}
