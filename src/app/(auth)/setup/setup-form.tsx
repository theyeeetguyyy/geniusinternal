"use client";

import { ShieldCheck } from "lucide-react";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { setupOwner, type FormState } from "../actions";

export function SetupForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(setupOwner, undefined);
  return (
    <form action={action} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="fullName">Your full name</Label>
        <Input id="fullName" name="fullName" autoComplete="name" required className="h-11" placeholder="Dhirendra Bandil" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required className="h-11" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="phone">Mobile (optional)</Label>
        <Input id="phone" name="phone" type="tel" autoComplete="tel" className="h-11" placeholder="+91 98267 12299" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className="h-11" />
        <p className="text-xs text-muted-foreground">At least 8 characters.</p>
      </div>
      {state?.error ? (
        <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" className="h-11 w-full" disabled={pending}>
        {pending ? <Spinner /> : <ShieldCheck />}
        Create owner account
      </Button>
    </form>
  );
}
