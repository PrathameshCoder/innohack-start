"use client";

// Log in and create account. Shown only when the app is built with Supabase settings.
import { useState } from "react";
import { Field, FormError, useSubmit } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { LIMITS } from "@/lib/core/validation";
import { backend } from "@/lib/data/use-app";

const MIN_PASSWORD = 8;
type Mode = "login" | "create";

export function AuthScreen() {
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  const creating = mode === "create";

  const { busy, error, setError, onSubmit } = useSubmit(async () => {
    if (backend.mode !== "online") return;
    setNotice("");
    if (!creating) {
      await backend.signIn(email, password);
    } else if ((await backend.signUp(name, email, password)) === "confirm-email") {
      setMode("login");
      setPassword("");
      setNotice("Check your email and confirm your account, then log in.");
    }
  });

  function choose(next: Mode) {
    setMode(next);
    setError("");
    setNotice("");
  }

  return (
    <div className="mx-auto w-full max-w-sm space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{creating ? "Create account" : "Log in"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          This is a test app. Use a made-up name and a password you use nowhere else.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
        {(["login", "create"] as const).map((option) => (
          <Button
            key={option}
            type="button"
            variant={mode === option ? "default" : "ghost"}
            className="h-9"
            aria-pressed={mode === option}
            onClick={() => choose(option)}
          >
            {option === "login" ? "Log in" : "Create account"}
          </Button>
        ))}
      </div>

      {notice ? (
        <p role="status" className="rounded-lg border p-3 text-sm">
          {notice}
        </p>
      ) : null}

      <Card>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            {creating ? (
              <Field id="auth-name" label="Name">
                <Input
                  id="auth-name"
                  className="h-10"
                  value={name}
                  maxLength={LIMITS.name}
                  required
                  autoComplete="nickname"
                  onChange={(event) => setName(event.target.value)}
                />
              </Field>
            ) : null}
            <Field id="auth-email" label="Email">
              <Input
                id="auth-email"
                type="email"
                className="h-10"
                value={email}
                required
                autoComplete="email"
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>
            <Field id="auth-password" label={creating ? `Password (at least ${MIN_PASSWORD} characters)` : "Password"}>
              <Input
                id="auth-password"
                type="password"
                className="h-10"
                value={password}
                required
                minLength={creating ? MIN_PASSWORD : undefined}
                autoComplete={creating ? "new-password" : "current-password"}
                onChange={(event) => setPassword(event.target.value)}
              />
            </Field>
            <FormError message={error} />
            <Button type="submit" className="h-10 w-full" disabled={busy}>
              {busy ? "Please wait…" : creating ? "Create account" : "Log in"}
            </Button>
          </form>
        </CardContent>
      </Card>
      {creating ? (
        <p className="text-xs text-muted-foreground">
          New accounts start as Participant. An admin can give you more rights.
        </p>
      ) : null}
    </div>
  );
}
