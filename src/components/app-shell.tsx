"use client";

// The frame around every page: sidebar and top bar, or the log in screen.
import { useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { AppSidebar, ThemeLabel, useToggleTheme } from "@/components/app-sidebar";
import { AuthScreen } from "@/components/auth-screen";
import { Wordmark } from "@/components/brand";
import { ProfileDialog, ResetDialog } from "@/components/dialogs";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { currentPerson } from "@/lib/core/actions";
import type { AppState } from "@/lib/data/backend";
import type { Problem } from "@/lib/data/store";
import { backend, useAppState } from "@/lib/data/use-app";

const PROBLEMS: Record<Exclude<Problem, null>, string> = {
  unreadable:
    "The saved demo data could not be read, so you are seeing fresh sample data. Press Reset demo in the menu to replace the damaged data.",
  unavailable: "This browser is not saving data. Your changes will be lost when you close or reload the page.",
};

// Whether the menu is collapsed, remembered on this device.
const MENU_KEY = "start-hub:menu";
const menuListeners = new Set<() => void>();
let menuChoice: string | null = null;

function readMenu(): boolean {
  try {
    menuChoice ??= window.localStorage.getItem(MENU_KEY);
  } catch {
    // Storage is blocked: the choice lasts until the page is closed.
  }
  return menuChoice !== "collapsed";
}

function saveMenu(open: boolean) {
  menuChoice = open ? "open" : "collapsed";
  try {
    window.localStorage.setItem(MENU_KEY, menuChoice);
  } catch {
    // As above.
  }
  menuListeners.forEach((listener) => listener());
}

function subscribeMenu(listener: () => void) {
  menuListeners.add(listener);
  return () => menuListeners.delete(listener);
}

function Brand() {
  return (
    <div className="flex items-center gap-2">
      <Link href="/" aria-label="START Hub, home">
        <Wordmark />
      </Link>
      <Badge className="border border-brand-pink/50 bg-brand-pink/10 text-brand-pink">Demo mode</Badge>
    </div>
  );
}

function Footer() {
  return (
    <footer className="mt-8 border-t pt-3 text-xs text-muted-foreground">
      <p>
        Hackathon prototype. Not an official START Nuremberg service.{" "}
        {backend.mode === "demo"
          ? "All people, events and posts are made-up sample data, saved only in this browser. The demo login protects nothing."
          : "Test accounts only: what you write is saved in a shared test database. Use made-up details."}{" "}
        The role permissions are our assumption until START confirms them.
      </p>
    </footer>
  );
}

// Used when there is no one to show a menu for.
function PlainFrame({ children }: { children: ReactNode }) {
  const toggleTheme = useToggleTheme();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-2 border-b px-4 py-3">
        <Brand />
        <Button variant="outline" className="h-10" onClick={toggleTheme}>
          <ThemeLabel />
        </Button>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        {children}
        <Footer />
      </main>
    </div>
  );
}

function ConnectionError({ message }: { message: string }) {
  return (
    <EmptyState title="The app could not load">
      <p>{message}</p>
      <div className="mt-3 flex justify-center gap-2">
        <Button
          className="h-10"
          onClick={() => {
            if (backend.mode === "online") backend.retry();
          }}
        >
          Try again
        </Button>
        <Button
          variant="outline"
          className="h-10"
          onClick={() => {
            backend.signOut().catch((error: Error) => toast.error(error.message));
          }}
        >
          Log out
        </Button>
      </div>
    </EmptyState>
  );
}

function MenuFrame({ app, children }: { app: AppState; children: ReactNode }) {
  const menuOpen = useSyncExternalStore(subscribeMenu, readMenu, () => true);
  const pathname = usePathname();
  const [dialog, setDialog] = useState<"profile" | "reset" | null>(null);
  const ready = app.status === "ready" ? app : null;

  return (
    <SidebarProvider open={menuOpen} onOpenChange={saveMenu}>
      <AppSidebar
        data={ready?.data ?? null}
        onEditProfile={() => setDialog("profile")}
        onReset={() => setDialog("reset")}
      />
      <SidebarInset className="min-w-0 bg-transparent">
        <header className="sticky top-0 z-30 flex items-center gap-2 border-b bg-background/70 px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 backdrop-blur-md">
          <SidebarTrigger className="size-11" aria-label="Show or hide the menu" />
          <Brand />
        </header>
        <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-5">
          {ready?.problem ? (
            <p
              role="alert"
              className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
            >
              {PROBLEMS[ready.problem]}
            </p>
          ) : null}
          <div key={pathname} className="rise">
            {children}
          </div>
          <Footer />
        </div>
      </SidebarInset>
      {ready ? (
        <ProfileDialog
          person={currentPerson(ready.data)}
          email={ready.email}
          open={dialog === "profile"}
          onOpenChange={(open) => setDialog(open ? "profile" : null)}
        />
      ) : null}
      <ResetDialog open={dialog === "reset"} onOpenChange={(open) => setDialog(open ? "reset" : null)} />
    </SidebarProvider>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const app = useAppState();
  if (app.status === "signed-out") {
    return (
      <PlainFrame>
        <AuthScreen />
      </PlainFrame>
    );
  }
  if (app.status === "error") {
    return (
      <PlainFrame>
        <ConnectionError message={app.message} />
      </PlainFrame>
    );
  }
  return <MenuFrame app={app}>{children}</MenuFrame>;
}
