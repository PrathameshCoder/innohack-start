"use client";

import { useState } from "react";
import { ShieldCheckIcon, UsersIcon, UserRoundIcon } from "lucide-react";
import { toast } from "sonner";
import { SELECT_CLASS } from "@/components/form";
import { EmptyState, Loading, PageHeading } from "@/components/states";
import { ActionError, currentPerson } from "@/lib/core/actions";
import { ROLES, ROLE_LABELS, ROLE_SUMMARIES, can } from "@/lib/core/permissions";
import type { Role } from "@/lib/core/types";
import { backend, useAppData } from "@/lib/data/use-app";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/event-presentation";

export function RolesView() {
  const snapshot = useAppData();
  const [pending, setPending] = useState<string | null>(null);
  if (!snapshot) return <Loading />;
  const { data } = snapshot;
  const viewer = currentPerson(data);

  if (!can(viewer.role, "roles.manage")) {
    return (
      <EmptyState title="Only admins can manage roles">
        {backend.mode === "demo"
          ? "Pick an admin under “Demo: viewing as” in the menu to open this page."
          : "Ask an admin if you need more rights."}
      </EmptyState>
    );
  }

  const adminCount = data.people.filter((person) => person.role === "admin").length;

  async function assign(personId: string, name: string, role: Role) {
    if (pending) return;
    setPending(personId);
    try {
      await backend.changeRole(personId, role);
      toast.success(`${name} is now ${ROLE_LABELS[role]}.`);
    } catch (error) {
      if (!(error instanceof ActionError)) console.error(error);
      toast.error(error instanceof ActionError ? error.message : "The role was not changed.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="reveal space-y-9">
      <div>
        <p className="eyebrow mb-3 text-primary">The people who make it happen</p>
        <PageHeading title="Meet the crew.">A good community is a team effort. Give everyone their place.</PageHeading>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {ROLES.map((role) => {
          const Icon = role === "admin" ? ShieldCheckIcon : role === "member" ? UsersIcon : UserRoundIcon;
          return (
            <div key={role} className="flex items-center gap-4 rounded-2xl border bg-card p-5">
              <span className="flex size-12 items-center justify-center rounded-xl bg-secondary text-primary">
                <Icon className="size-6" strokeWidth={1.5} />
              </span>
              <div>
                <p className="text-3xl font-bold tracking-tight">
                  {data.people.filter((person) => person.role === role).length}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{ROLE_LABELS[role]}s</p>
              </div>
            </div>
          );
        })}
      </div>

      <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
        {data.people.map((person) => {
          const lastAdmin = person.role === "admin" && adminCount === 1;
          return (
            <li key={person.id} className="flex flex-wrap items-center justify-between gap-4 p-5 sm:px-6">
              <div className="flex min-w-0 items-center gap-4">
                <span className="avatar size-11 ring-0">{initials(person.name)}</span>
                <div className="min-w-0">
                  <p className="font-medium break-words">
                    {person.name}
                    {person.id === viewer.id ? " (you)" : ""}
                  </p>
                  {person.about ? <p className="text-xs break-words text-muted-foreground">{person.about}</p> : null}
                  {lastAdmin ? (
                    <p className="text-xs text-muted-foreground">The only admin. Make someone else admin first.</p>
                  ) : null}
                </div>
              </div>
              <select
                aria-label={`Role of ${person.name}`}
                className={cn(SELECT_CLASS, "w-40 rounded-full text-sm")}
                value={person.role}
                disabled={lastAdmin || pending !== null}
                onChange={(event) => assign(person.id, person.name, event.target.value as Role)}
              >
                {ROLES.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABELS[role]}
                  </option>
                ))}
              </select>
            </li>
          );
        })}
      </ul>

      <section className="space-y-5 rounded-2xl bg-secondary/50 p-6">
        <h2 className="text-lg font-bold tracking-tight">A little clarity on roles</h2>
        <dl className="grid gap-6 text-sm sm:grid-cols-3">
          {ROLES.map((role) => (
            <div key={role}>
              <dt className="font-medium">{ROLE_LABELS[role]}</dt>
              <dd className="mt-2 leading-relaxed text-muted-foreground">{ROLE_SUMMARIES[role]}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-muted-foreground">These permissions are our assumption until START confirms them.</p>
      </section>
    </div>
  );
}
