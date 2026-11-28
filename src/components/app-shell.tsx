"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDaysIcon, HouseIcon, MessagesSquareIcon, RotateCcwIcon, UsersIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { currentPerson, viewAs } from "@/lib/core/actions";
import { ROLE_LABELS, can, type Action } from "@/lib/core/permissions";
import { resetDemo, updateData, useAppData } from "@/lib/data/use-app-data";
import type { Problem } from "@/lib/data/store";
import { cn } from "@/lib/utils";

const NAV: { href: string; label: string; icon: typeof HouseIcon; needs?: Action }[] = [
  { href: "/", label: "Home", icon: HouseIcon },
  { href: "/events", label: "Events", icon: CalendarDaysIcon },
  { href: "/community", label: "Community", icon: MessagesSquareIcon },
  { href: "/roles", label: "Roles", icon: UsersIcon, needs: "roles.manage" },
];

const PROBLEMS: Record<Exclude<Problem, null>, string> = {
  unreadable:
    "The saved demo data could not be read, so you are seeing fresh sample data. Press Reset demo to replace the damaged data.",
  unavailable: "This browser is not saving data. Your changes will be lost when you close or reload the page.",
};

function ResetDemoButton() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-10">
          <RotateCcwIcon />
          Reset demo
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reset the demo?</DialogTitle>
          <DialogDescription>
            Everything saved in this browser is replaced with the sample data.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" className="h-10">
              Cancel
            </Button>
          </DialogClose>
          <Button
            className="h-10"
            onClick={() => {
              resetDemo();
              setOpen(false);
              toast.success("Demo reset to the sample data.");
            }}
          >
            Yes, reset
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const snapshot = useAppData();
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  const viewer = snapshot ? currentPerson(snapshot.data) : null;
  const items = NAV.filter((item) => !item.needs || (viewer && can(viewer.role, item.needs)));

  const links = (className: string, activeClass: string, idleClass: string) =>
    items.map(({ href, label, icon: Icon }) => {
      const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
      return (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn(className, active ? activeClass : idleClass)}
        >
          <Icon className="size-5 md:size-4" aria-hidden />
          {label}
        </Link>
      );
    });

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b bg-background">
        <div className="mx-auto w-full max-w-3xl space-y-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Link href="/" className="text-lg font-bold tracking-tight">
                START Hub
              </Link>
              <Badge className="bg-amber-100 text-amber-900">Demo mode</Badge>
            </div>
            {snapshot ? <ResetDemoButton /> : null}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <span className="shrink-0 text-muted-foreground">Viewing as</span>
            <select
              className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-background px-2 text-base md:max-w-xs md:text-sm"
              value={viewer?.id ?? ""}
              disabled={!snapshot}
              onChange={(event) => {
                const id = event.target.value;
                updateData((data) => viewAs(data, id));
              }}
            >
              {snapshot?.data.people.map((person) => (
                <option key={person.id} value={person.id}>
                  {ROLE_LABELS[person.role]}: {person.name}
                </option>
              ))}
            </select>
          </label>
          <nav aria-label="Main" className="hidden gap-1 md:flex">
            {links(
              "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium",
              "bg-primary text-primary-foreground",
              "text-muted-foreground hover:bg-muted",
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-5">
        {snapshot?.problem ? (
          <p role="alert" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
            {PROBLEMS[snapshot.problem]}
          </p>
        ) : null}
        {children}
      </main>

      <footer className="mx-auto w-full max-w-3xl px-4 pb-24 text-xs text-muted-foreground md:pb-6">
        <p className="border-t pt-3">
          Hackathon prototype. Not an official START Nuremberg service. All people, events and posts are made-up sample
          data, saved only in this browser. The role permissions are our assumption until START confirms them.
        </p>
      </footer>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {links(
          "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium",
          "text-primary",
          "text-muted-foreground",
        )}
      </nav>
    </div>
  );
}
