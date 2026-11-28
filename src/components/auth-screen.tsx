"use client";

// Log in. In the demo there are three made-up accounts, one per role. With
// Supabase settings, people can also create their own account.
import { useState } from "react";
import { Field, FormError, useSubmit } from "@/components/form";
import { Eyebrow } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DEMO_ACCOUNTS } from "@/lib/core/demo-accounts";
import { LIMITS } from "@/lib/core/validation";
import { backend } from "@/lib/data/use-app";

const MIN_PASSWORD = 8;
type Mode = "login" | "create";

function DemoAccounts() {
  const [problem, setProblem] = useState("");
  return (
    <section className="space-y-2" aria-labelledby="demo-accounts">
      <h2 id="demo-accounts" className="font-semibold">
        Demo accounts
      </h2>
      <ul className="space-y-2">
        {DEMO_ACCOUNTS.map((account) => (
          <li key={account.email} className="flex items-center justify-between gap-3 rounded-lg border p-3">
            <div className="min-w-0 text-xs text-muted-foreground">
              <p className="text-sm font-medium text-foreground">{account.label}</p>
              <p className="break-all">{account.email}</p>
              <p className="break-all">{account.password}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-10 shrink-0"
              aria-label={`Log in as ${account.label}`}
              onClick={() => {
                backend.signIn(account.email, account.password).then(
                  () => window.scrollTo(0, 0),
                  (e: Error) => setProblem(e.message),
                );
              }}
            >
              Log in
            </Button>
          </li>
        ))}
      </ul>
      <FormError message={problem} />
      <p className="text-xs text-muted-foreground">
        These made-up logins are for showing each role. They protect nothing.
      </p>
    </section>
  );
}

export function AuthScreen() {
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  const online = backend.mode === "online";
  const creating = online && mode === "create";

  const { busy, error, setError, onSubmit } = useSubmit(async () => {
    setNotice("");
    if (creating && backend.mode === "online") {
      if ((await backend.signUp(name, email, password)) === "confirm-email") {
        setMode("login");
        setPassword("");
        setNotice("Check your email and confirm your account, then log in.");
      }
    } else {
      await backend.signIn(email, password);
      window.scrollTo(0, 0);
    }
  });

  function choose(next: Mode) {
    setMode(next);
    setError("");
    setNotice("");
  }

  return (
    <div className="stagger mx-auto w-full max-w-sm space-y-4">
      <div>
        <Eyebrow>Community hub prototype</Eyebrow>
        <h1 className="underscore text-4xl font-extrabold tracking-tight uppercase">
          {creating ? "Create account" : "Log in"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {online
            ? "This is a test app. Use a made-up name and a password you use nowhere else."
            : "Pick one of the demo accounts below, or type its details."}
        </p>
      </div>

      {online ? (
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
      ) : null}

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
            <Button type="submit" className="cta-sweep h-11 w-full" disabled={busy}>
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
      {online ? null : <DemoAccounts />}
    </div>
  );
}
