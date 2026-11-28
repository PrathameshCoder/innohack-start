"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { AsteriskIcon } from "lucide-react";
import { toast } from "sonner";
import { AppNavigation, Brand, ThemeToggle } from "@/components/app-navigation";
import { AuthScreen } from "@/components/auth-screen";
import { ProfileDialog, ResetDialog } from "@/components/dialogs";
import { EmptyState, Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { currentPerson } from "@/lib/core/actions";
import type { Problem } from "@/lib/data/store";
import { backend, useAppState } from "@/lib/data/use-app";

const PROBLEMS: Record<Exclude<Problem, null>, string> = {
  unreadable:
    "Your saved demo data could not be read. You are seeing fresh samples. Reset the demo from your account menu to replace it.",
  unavailable: "This browser is not saving data. Changes will be lost when you close or reload the page.",
};

function Footer() {
  return (
    <footer className="mt-20 border-t">
      <div className="page-width flex flex-col justify-between gap-5 py-8 sm:flex-row sm:items-start">
        <div>
          <Brand />
          <p className="mt-3 text-sm text-muted-foreground">Big ideas start with showing up.</p>
        </div>
        <div className="max-w-lg text-sm leading-relaxed text-muted-foreground">
          <span className="mb-2 inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium text-foreground">
            Demo mode
          </span>
          <p>
            Hackathon prototype. Not an official START Nuremberg service.{" "}
            {backend.mode === "demo"
              ? "Made-up people and START events; Find events lists real ones. Changes stay in this browser."
              : "Shared test database. Please use made-up details."}{" "}
            Role permissions await START confirmation.
          </p>
        </div>
      </div>
    </footer>
  );
}

function ConnectionError({ message }: { message: string }) {
  return (
    <EmptyState title="We couldn't get connected">
      <p>{message}</p>
      <div className="mt-5 flex justify-center gap-3">
        <Button
          onClick={() => {
            if (backend.mode === "online") backend.retry();
          }}
        >
          Try again
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            if (backend.mode === "online") void backend.signOut().catch((error: Error) => toast.error(error.message));
          }}
        >
          Log out
        </Button>
      </div>
    </EmptyState>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const app = useAppState();
  const [dialog, setDialog] = useState<"profile" | "reset" | null>(null);
  const ready = app.status === "ready" ? app : null;

  if (app.status === "signed-out" || app.status === "error") {
    return (
      <div className="min-h-dvh">
        <header className="page-width flex h-20 items-center justify-between border-b">
          <Brand />
          <ThemeToggle />
        </header>
        <main id="main-content" className="page-width py-10 sm:py-16">
          {app.status === "signed-out" ? <AuthScreen /> : <ConnectionError message={app.message} />}
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main-content"
        className="sr-only fixed top-3 left-3 z-50 rounded-lg bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only"
      >
        Skip to content
      </a>
      <AppNavigation
        data={ready?.data ?? null}
        onEditProfile={() => setDialog("profile")}
        onReset={() => setDialog("reset")}
      />
      <main id="main-content" className="page-width flex-1 py-8 sm:py-12">
        {ready?.problem ? (
          <p role="alert" className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            {PROBLEMS[ready.problem]}
          </p>
        ) : null}
        {app.status === "loading" ? <Loading /> : children}
      </main>
      <div className="page-width mt-12">
        <div className="flex flex-col justify-between gap-5 rounded-2xl bg-secondary px-6 py-6 sm:flex-row sm:items-center sm:px-8">
          <div className="flex items-center gap-4">
            <AsteriskIcon className="size-10 shrink-0 text-primary" />
            <div>
              <p className="text-lg font-bold tracking-tight">Find your people. Make your thing.</p>
              <p className="mt-1 text-sm text-muted-foreground">The conversation keeps going between events.</p>
            </div>
          </div>
          <Button asChild variant="outline" className="h-11 rounded-full px-5">
            <Link href="/community">Meet the community</Link>
          </Button>
        </div>
      </div>
      <Footer />
      {ready ? (
        <ProfileDialog
          person={currentPerson(ready.data)}
          email={ready.email}
          open={dialog === "profile"}
          onOpenChange={(open) => setDialog(open ? "profile" : null)}
        />
      ) : null}
      <ResetDialog open={dialog === "reset"} onOpenChange={(open) => setDialog(open ? "reset" : null)} />
    </div>
  );
}
