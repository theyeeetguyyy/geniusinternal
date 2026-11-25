import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

const PALETTE = [
  "bg-[oklch(0.9_0.05_262)] text-[oklch(0.3_0.08_262)]",
  "bg-[oklch(0.92_0.07_80)] text-[oklch(0.38_0.09_60)]",
  "bg-[oklch(0.92_0.05_152)] text-[oklch(0.35_0.08_152)]",
  "bg-[oklch(0.92_0.05_240)] text-[oklch(0.35_0.09_240)]",
  "bg-[oklch(0.92_0.05_300)] text-[oklch(0.38_0.1_300)]",
  "bg-[oklch(0.93_0.04_25)] text-[oklch(0.42_0.12_25)]",
];

function pick(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

export function PersonAvatar({ name, src, className }: { name: string | null | undefined; src?: string | null; className?: string }) {
  const n = name ?? "?";
  return (
    <Avatar className={cn("size-7 rounded-full", className)}>
      {src ? <AvatarImage src={src} alt="" /> : null}
      <AvatarFallback className={cn("text-[11px] font-semibold", pick(n))}>{initials(n)}</AvatarFallback>
    </Avatar>
  );
}
