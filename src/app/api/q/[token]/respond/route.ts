import { NextResponse, type NextRequest } from "next/server";

import { supabaseAdmin } from "@/lib/supabase/admin";

const ACTIONS = {
  accept: { title: "wants to go ahead", body: "Tapped \"Yes, I want to go ahead\" on the proposal link. Call now.", task: "Customer wants to go ahead: call and book" },
  callback: { title: "asked for a call back", body: "Tapped \"I have questions, call me\" on the proposal link.", task: "Customer asked for a call back" },
} as const;

/** The customer answered from their proposal link: tell the salesperson and put a call on their list. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[\w-]{16,64}$/.test(token)) return NextResponse.json({ ok: false }, { status: 404 });
  const body = (await request.json().catch(() => ({}))) as { action?: string };
  const action = body.action === "accept" || body.action === "callback" ? body.action : null;
  if (!action) return NextResponse.json({ ok: false }, { status: 400 });

  const admin = supabaseAdmin();
  const { data: quote } = await admin
    .from("quotes")
    .select("id, number, client_name, owner_id, lead_id")
    .eq("share_token", token)
    .eq("share_enabled", true)
    .maybeSingle();
  if (!quote) return NextResponse.json({ ok: false }, { status: 404 });

  const a = ACTIONS[action];
  const event = `customer_${action}`;

  // Ignore repeats within 10 minutes (double taps, refreshes).
  if (quote.lead_id) {
    const since = new Date(Date.now() - 10 * 60_000).toISOString();
    const { count } = await admin
      .from("activities")
      .select("id", { count: "exact", head: true })
      .eq("lead_id", quote.lead_id)
      .eq("meta->>event", event)
      .gte("occurred_at", since);
    if (count) return NextResponse.json({ ok: true });
  }

  let assignee = quote.owner_id;
  if (quote.lead_id) {
    const { data: lead } = await admin.from("leads").select("assigned_to").eq("id", quote.lead_id).maybeSingle();
    assignee = lead?.assigned_to ?? quote.owner_id;
    await admin.from("activities").insert({
      lead_id: quote.lead_id,
      type: "quote",
      body: `${quote.client_name}: ${a.body}`,
      actor_id: null,
      meta: { quote_id: quote.id, number: quote.number, event },
    });
    if (assignee) {
      await admin.from("tasks").insert({
        lead_id: quote.lead_id,
        title: a.task,
        type: "call",
        priority: "high",
        due_at: new Date(Date.now() + 15 * 60_000).toISOString(),
        assigned_to: assignee,
        created_by: null,
      });
    }
  }

  const people = new Set([quote.owner_id, assignee].filter(Boolean) as string[]);
  if (people.size) {
    await admin.from("notifications").insert(
      [...people].map((user_id) => ({
        user_id,
        kind: "quote_response",
        title: `${quote.client_name} ${a.title}`,
        body: `Quote ${quote.number}. ${action === "accept" ? "Call now to book." : "Please call back."}`,
        link: `/quotes/${quote.id}`,
      })),
    );
  }
  return NextResponse.json({ ok: true });
}
