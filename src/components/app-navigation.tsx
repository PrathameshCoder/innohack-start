"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AsteriskIcon,
  ChevronDownIcon,
  LogOutIcon,
  MapPinIcon,
  MoonIcon,
  PencilIcon,
  RotateCcwIcon,
  SunIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { ScrollRow } from "@/components/scroll-row";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { currentPerson } from "@/lib/core/actions";
import { ROLE_LABELS, can } from "@/lib/core/permissions";
import type { AppData } from "@/lib/core/types";
import { backend } from "@/lib/data/use-app";
import { initials } from "@/lib/event-presentation";
import { cn } from "@/lib/utils";

export function Brand() {
  return (
    <Link
      href="/"
      aria-label="START Hub home"
      className="inline-flex shrink-0 items-center gap-1 text-2xl font-black tracking-[-0.07em]"
    >
      START
      <AsteriskIcon className="size-7 text-primary" strokeWidth={3} />
      <span className="ml-0.5 text-base font-medium tracking-[-0.04em]">hub</span>
    </Link>
  );
}

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-10 rounded-full"
      aria-label="Switch color theme"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <MoonIcon className="size-4 dark:hidden" />
      <SunIcon className="hidden size-4 dark:block" />
    </Button>
  );
}

function MoreAreas({
  items,
  pathname,
  compact = false,
}: {
  items: { href: string; label: string }[];
  pathname: string;
  compact?: boolean;
}) {
  if (!items.length) return null;
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className={cn(
            "h-10 shrink-0 rounded-full px-3 text-sm",
            compact && "px-1.5 text-[13px]",
            items.some((item) => item.href === pathname) && "bg-secondary",
          )}
          aria-label="More areas"
        >
          More
          <ChevronDownIcon className="size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {items.map((item) => (
          <DropdownMenuItem key={item.href} asChild>
            <Link href={item.href} aria-current={pathname === item.href ? "page" : undefined}>
              {item.label}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppNavigation({
  data,
  onEditProfile,
  onReset,
}: {
  data: AppData | null;
  onEditProfile: () => void;
  onReset: () => void;
}) {
  const pathname = usePathname().replace(/\/$/, "") || "/";
  const router = useRouter();
  const viewer = data ? currentPerson(data) : null;
  const navigation = [
    { href: "/", label: "Discover" },
    { href: "/events", label: "The lineup", short: "Lineup" },
    { href: "/discover", label: "Find events", short: "Find" },
    { href: "/community", label: "Community" },
  ];
  const more = [
    ...(backend.mode === "demo"
      ? [
          { href: "/pitches", label: "Pitch room" },
          { href: "/board", label: "Ask and offer" },
        ]
      : []),
    ...(viewer && can(viewer.role, "helper.use") ? [{ href: "/helper", label: "Event helper" }] : []),
    ...(viewer && can(viewer.role, "roles.manage") ? [{ href: "/roles", label: "The crew" }] : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur-xl">
      <div className="page-width flex h-20 items-center justify-between gap-5">
        <Brand />
        <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
          {navigation.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              className={cn(
                "rounded-full px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted",
                pathname === href ? "bg-foreground text-background hover:bg-foreground/90" : "text-muted-foreground",
              )}
            >
              {label}
            </Link>
          ))}
          <MoreAreas items={more} pathname={pathname} />
        </nav>
        <div className="flex items-center gap-2 sm:gap-4">
          <span className="hidden items-center gap-1.5 text-sm text-muted-foreground xl:flex">
            <MapPinIcon className="size-4" />
            Nuremberg, DE
          </span>
          <ThemeToggle />
          {viewer ? (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-11 gap-2 rounded-full pr-2 pl-1" aria-label="Open account menu">
                  <span className="avatar bg-[#dcd6ff] text-[#3b315c] ring-0">{initials(viewer.name)}</span>
                  <ChevronDownIcon className="size-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72">
                <DropdownMenuLabel className="block px-3 py-2">
                  <span className="block truncate font-semibold">{viewer.name}</span>
                  <span className="text-sm font-normal text-muted-foreground">{ROLE_LABELS[viewer.role]}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={onEditProfile}>
                  <PencilIcon />
                  Edit profile
                </DropdownMenuItem>
                {backend.mode === "demo" && data ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={onReset}>
                      <RotateCcwIcon />
                      Reset demo
                    </DropdownMenuItem>
                  </>
                ) : null}
                <DropdownMenuItem
                  onSelect={() => {
                    void backend.signOut().then(
                      () => router.push("/"),
                      (error: Error) => toast.error(error.message),
                    );
                  }}
                >
                  <LogOutIcon />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      </div>
      <nav aria-label="Mobile navigation" className="page-width pb-2 md:hidden">
        <ScrollRow className="gap-0.5 px-0">
          {navigation.map(({ href, label, short }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              className={cn(
                "min-w-fit flex-1 rounded-full px-1.5 py-2 text-center text-[13px] font-medium",
                pathname === href ? "bg-foreground text-background" : "text-muted-foreground",
              )}
            >
              {short ?? label}
            </Link>
          ))}
          <MoreAreas items={more} pathname={pathname} compact />
        </ScrollRow>
      </nav>
    </header>
  );
}
