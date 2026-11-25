import { ToneBadge } from "@/components/badges";

export const QUOTE_STATUS: Record<string, { label: string; color: string }> = {
  draft: { label: "Draft", color: "slate" },
  sent: { label: "Sent", color: "blue" },
  accepted: { label: "Accepted", color: "green" },
  rejected: { label: "Rejected", color: "red" },
  expired: { label: "Expired", color: "amber" },
};

export function QuoteStatusBadge({ status }: { status: string }) {
  const s = QUOTE_STATUS[status] ?? QUOTE_STATUS.draft!;
  return <ToneBadge color={s.color}>{s.label}</ToneBadge>;
}
