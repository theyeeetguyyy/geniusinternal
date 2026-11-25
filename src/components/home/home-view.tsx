"use client";

import { useAccess } from "@/lib/access";

export function HomeView() {
  const { profile } = useAccess();
  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-semibold tracking-[-0.03em]">Namaste, {profile.full_name.split(" ")[0]}</h1>
    </div>
  );
}
