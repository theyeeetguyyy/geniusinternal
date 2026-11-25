import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { isSetupDone } from "@/lib/server/setup";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "Set up" };

export default function SetupPage() {
  return (
    <>
      <h2 className="text-2xl font-semibold tracking-[-0.03em]">Set up Genius OS</h2>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Create the owner account. The owner can do everything and adds the rest of the team.
      </p>
      <div className="mt-8">
        <Suspense fallback={<Skeleton className="h-72 w-full" />}>
          <SetupGate />
        </Suspense>
      </div>
    </>
  );
}

async function SetupGate() {
  await connection();
  if (await isSetupDone()) {
    return (
      <div className="rounded-xl border bg-card p-5 text-sm">
        <p className="font-medium">Setup is already complete.</p>
        <p className="mt-1 text-muted-foreground">Ask your admin to create your account, then sign in.</p>
        <Link href="/login" className="mt-4 inline-block font-medium underline underline-offset-4">
          Go to sign in
        </Link>
      </div>
    );
  }
  return <SetupForm />;
}
