"use client";

// Demo accounts and Supabase sign-in share the same form and account state.
import { useState } from "react";
import { CommunityArtwork } from "@/components/event-poster";
import { Field, FormError, useSubmit } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { LIMITS } from "@/lib/core/validation";
import { DEMO_ACCOUNTS } from "@/lib/core/demo-accounts";
import { backend } from "@/lib/data/use-app";

const MIN_PASSWORD = 8;
type Mode = "login" | "create";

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
    if (!creating) {
      await backend.signIn(email, password);
    } else if (backend.mode === "online" && (await backend.signUp(name, email, password)) === "confirm-email") {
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
    <div className="reveal grid items-center gap-12 lg:grid-cols-2 lg:gap-24">
      <div className="hidden space-y-6 lg:block">
        <CommunityArtwork />
        <p className="text-center text-sm text-muted-foreground">Your next big thing might start with a hello.</p>
      </div>
      <div className="mx-auto w-full max-w-md space-y-6">
        <div>
          <p className="eyebrow mb-3 text-primary">Your people are here</p>
          <h1 className="text-4xl font-bold tracking-[-0.055em] sm:text-5xl">
            {creating ? "Make yourself at home." : "Good to see you."}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            {creating
              ? "A little curiosity is all you need. Join the START community."
              : "Log in for good people, fresh ideas, and plans worth making."}
          </p>
        </div>

        {online ? (
          <div className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1.5">
            {(["login", "create"] as const).map((option) => (
              <Button
                key={option}
                type="button"
                variant={mode === option ? "default" : "ghost"}
                className="h-10 rounded-full"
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

        <Card className="rounded-2xl py-6 shadow-none ring-border">
          <CardContent className="px-6">
            <form onSubmit={onSubmit} className="space-y-4">
              {creating ? (
                <Field id="auth-name" label="Name">
                  <Input
                    id="auth-name"
                    className="h-12 rounded-xl"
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
                  className="h-12 rounded-xl"
                  value={email}
                  required
                  autoComplete="email"
                  onChange={(event) => setEmail(event.target.value)}
                />
              </Field>
              <Field
                id="auth-password"
                label={creating ? `Password (at least ${MIN_PASSWORD} characters)` : "Password"}
              >
                <Input
                  id="auth-password"
                  type="password"
                  className="h-12 rounded-xl"
                  value={password}
                  required
                  minLength={creating ? MIN_PASSWORD : undefined}
                  autoComplete={creating ? "new-password" : "current-password"}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </Field>
              <FormError message={error} />
              <Button type="submit" className="h-12 w-full rounded-full" disabled={busy}>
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
        {!online ? (
          <section aria-labelledby="demo-accounts" className="space-y-3">
            <h2 id="demo-accounts" className="font-semibold">
              Try a demo account
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((account) => (
                <Button
                  key={account.email}
                  variant="outline"
                  className="h-11 rounded-full"
                  aria-label={`Log in as ${account.label}`}
                  onClick={() => {
                    void backend
                      .signIn(account.email, account.password)
                      .catch((problem: Error) => setError(problem.message));
                  }}
                >
                  {account.label}
                </Button>
              ))}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              These made-up accounts demonstrate each role. They protect nothing. Changes stay in this browser.
            </p>
          </section>
        ) : null}
        <p className="text-sm leading-relaxed text-muted-foreground">
          This is a test app. Use a made-up name and a password you use nowhere else.
        </p>
      </div>
    </div>
  );
}
