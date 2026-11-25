import { createHash } from "node:crypto";

import { NextResponse, type NextRequest } from "next/server";

import { supabaseAdmin } from "@/lib/supabase/admin";

/** Customer opened their proposal link. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[\w-]{16,64}$/.test(token)) return new NextResponse(null, { status: 404 });
  const ua = request.headers.get("user-agent")?.slice(0, 300) ?? null;
  if (ua && /bot|crawler|spider|facebookexternalhit|whatsapp|preview/i.test(ua)) return new NextResponse(null, { status: 204 });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const ipHash = ip ? createHash("sha256").update(`${ip}:${process.env.PDF_SIGNING_SECRET ?? ""}`).digest("hex").slice(0, 24) : null;
  await supabaseAdmin().rpc("record_quote_view", { p_token: token, p_user_agent: ua ?? undefined, p_ip_hash: ipHash ?? undefined });
  return new NextResponse(null, { status: 204 });
}
