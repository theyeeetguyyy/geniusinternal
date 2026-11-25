import { NextResponse, type NextRequest } from "next/server";

import { urlToPdf } from "@/lib/server/chromium";
import { signPrintToken } from "@/lib/server/pdf-token";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const maxDuration = 60;

/** PDF download from the customer's link (only while the link is switched on). */
export async function GET(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[\w-]{16,64}$/.test(token)) return new NextResponse("Not found", { status: 404 });
  const { data: quote } = await supabaseAdmin()
    .from("quotes")
    .select("id, number, client_name")
    .eq("share_token", token)
    .eq("share_enabled", true)
    .maybeSingle();
  if (!quote) return new NextResponse("This link is no longer active.", { status: 404 });
  try {
    const pdf = await urlToPdf(`${request.nextUrl.origin}/print/quotes/${quote.id}?token=${encodeURIComponent(signPrintToken(quote.id))}`);
    const name = `Genius-Solar-Proposal-${(quote.number ?? "").replace(/[^\w]+/g, "-")}.pdf`;
    return new NextResponse(Buffer.from(pdf), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
    });
  } catch (e) {
    console.error("Customer PDF failed", e);
    return new NextResponse("Could not create the PDF right now. Please try again in a minute.", { status: 500 });
  }
}
