import { NextResponse, type NextRequest } from "next/server";

import { urlToPdf } from "@/lib/server/chromium";
import { signPrintToken } from "@/lib/server/pdf-token";
import { supabaseServer } from "@/lib/supabase/server";

export const maxDuration = 60;

/** Download the proposal PDF. Anyone who can see the quote (RLS) can download it. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await supabaseServer();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return new NextResponse("Please sign in again.", { status: 401 });

  const { data: quote } = await supabase.from("quotes").select("id, number, client_name").eq("id", id).maybeSingle();
  if (!quote) return new NextResponse("Quote not found.", { status: 404 });

  try {
    const token = signPrintToken(id);
    const pdf = await urlToPdf(`${request.nextUrl.origin}/print/quotes/${id}?token=${encodeURIComponent(token)}`);
    const name = `Genius-Solar-Proposal-${(quote.number ?? id).replace(/[^\w]+/g, "-")}-${(quote.client_name || "client").replace(/[^\w]+/g, "-")}.pdf`;
    return new NextResponse(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${name}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("PDF export failed", e);
    return new NextResponse(`PDF export failed: ${(e as Error).message}`, { status: 500 });
  }
}
