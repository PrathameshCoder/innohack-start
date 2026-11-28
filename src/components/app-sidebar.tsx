"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDaysIcon,
  HouseIcon,
  LogOutIcon,
  MessagesSquareIcon,
  MoonIcon,
  PencilIcon,
  RotateCcwIcon,
  SunIcon,
  UsersIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { SELECT_CLASS } from "@/components/form";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { currentPerson } from "@/lib/core/actions";
import { ROLE_LABELS, can, type Action } from "@/lib/core/permissions";
import type { AppData } from "@/lib/core/types";
import { backend } from "@/lib/data/use-app";

const NAV: { href: string; label: string; icon: typeof HouseIcon; needs?: Action }[] = [
  { href: "/", label: "Home", icon: HouseIcon },
  { href: "/events", label: "Events", icon: CalendarDaysIcon },
  { href: "/community", label: "Community", icon: MessagesSquareIcon },
  { href: "/roles", label: "Roles", icon: UsersIcon, needs: "roles.manage" },
];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => [...word][0] ?? "")
    .join("")
    .toUpperCase();

// Both labels are in the page; the theme decides which one shows. This avoids a
// flash of the wrong one while the page loads.
export function ThemeLabel() {
  return (
    <>
      <MoonIcon className="dark:hidden" aria-hidden />
      <SunIcon className="hidden dark:block" aria-hidden />
      <span className="dark:hidden">Dark theme</span>
      <span className="hidden dark:inline">Light theme</span>
    </>
  );
}

export function useToggleTheme() {
  const { resolvedTheme, setTheme } = useTheme();
  return () => setTheme(resolvedTheme === "dark" ? "light" : "dark");
}

interface Props {
  data: AppData | null;
  onEditProfile: () => void;
  onReset: () => void;
}

export function AppSidebar({ data, onEditProfile, onReset }: Props) {
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  const { setOpenMobile } = useSidebar();
  const toggleTheme = useToggleTheme();
  const viewer = data ? currentPerson(data) : null;
  const items = NAV.filter((item) => !item.needs || (viewer && can(viewer.role, item.needs)));

  // On a phone the menu closes before a pop-up opens.
  const open = (dialog: () => void) => () => {
    setOpenMobile(false);
    dialog();
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <Link href="/" onClick={() => setOpenMobile(false)} className="flex items-center gap-2 rounded-md py-1">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-xs font-bold text-sidebar-primary-foreground">
            SH
          </span>
          <span className="truncate font-bold group-data-[collapsible=icon]:hidden">START Hub</span>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <nav aria-label="Main">
              <SidebarMenu>
                {items.map(({ href, label, icon: Icon }) => {
                  const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
                  return (
                    <SidebarMenuItem key={href}>
                      <SidebarMenuButton asChild isActive={active} tooltip={label} className="h-10 md:h-9">
                        <Link href={href} aria-current={active ? "page" : undefined} onClick={() => setOpenMobile(false)}>
                          <Icon aria-hidden />
                          <span>{label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </nav>
          </SidebarGroupContent>
        </SidebarGroup>

        {backend.mode === "demo" && data ? (
          <SidebarGroup className="group-data-[collapsible=icon]:hidden">
            <SidebarGroupLabel asChild>
              <label htmlFor="viewing-as">Demo: viewing as</label>
            </SidebarGroupLabel>
            <SidebarGroupContent className="px-2">
              <select
                id="viewing-as"
                className={SELECT_CLASS}
                value={data.currentPersonId}
                onChange={(event) => {
                  if (backend.mode === "demo") backend.viewAs(event.target.value);
                }}
              >
                {data.people.map((person) => (
                  <option key={person.id} value={person.id}>
                    {ROLE_LABELS[person.role]}: {person.name}
                  </option>
                ))}
              </select>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          {backend.mode === "demo" ? (
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="Reset demo" className="h-10 md:h-9" disabled={!data} onClick={open(onReset)}>
                <RotateCcwIcon aria-hidden />
                <span>Reset demo</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ) : null}
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Switch theme" className="h-10 md:h-9" onClick={toggleTheme}>
              <ThemeLabel />
            </SidebarMenuButton>
          </SidebarMenuItem>
          {backend.mode === "online" ? (
            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip="Log out"
                className="h-10 md:h-9"
                onClick={() => {
                  if (backend.mode !== "online") return;
                  setOpenMobile(false);
                  backend.signOut().catch((error: Error) => toast.error(error.message));
                }}
              >
                <LogOutIcon aria-hidden />
                <span>Log out</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ) : null}
        </SidebarMenu>
        <SidebarSeparator className="mx-0" />
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="Edit profile"
              aria-label={viewer ? `Edit profile of ${viewer.name}` : "Profile"}
              disabled={!viewer}
              onClick={open(onEditProfile)}
            >
              <span
                aria-hidden
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sidebar-accent text-xs font-semibold text-sidebar-accent-foreground ring-1 ring-sidebar-border"
              >
                {viewer ? initials(viewer.name) : ""}
              </span>
              <span className="grid min-w-0 flex-1 text-left leading-tight">
                <span className="truncate font-medium">{viewer?.name ?? "Loading"}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {viewer ? ROLE_LABELS[viewer.role] : ""}
                </span>
              </span>
              <PencilIcon aria-hidden className="text-muted-foreground" />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
