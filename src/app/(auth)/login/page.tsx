import type { Metadata } from "next";
import { Suspense } from "react";

import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h2 className="text-2xl font-semibold tracking-[-0.03em]">Sign in</h2>
      <p className="mt-1.5 text-sm text-muted-foreground">Use your work email or employee ID (like GS-002).</p>
      <div className="mt-8">
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </>
  );
}
