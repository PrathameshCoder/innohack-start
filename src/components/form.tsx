"use client";

// Shared pieces for the app's forms.
import { useState, type FormEvent, type ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { ActionError } from "@/lib/core/validation";

export const SELECT_CLASS =
  "h-10 w-full min-w-0 rounded-lg border border-input bg-background px-2 text-base text-foreground disabled:opacity-60 md:text-sm";

export function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

export function FormError({ message }: { message: string }) {
  return message ? (
    <p role="alert" className="text-sm font-medium text-destructive">
      {message}
    </p>
  ) : null;
}

// Runs an action once at a time and keeps the message to show if it is refused.
export function useSubmit(action: () => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (problem) {
      if (!(problem instanceof ActionError)) console.error(problem);
      setError(problem instanceof ActionError ? problem.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, setError, onSubmit };
}
