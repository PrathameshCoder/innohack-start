"use client";

import { toast } from "sonner";
import { SELECT_CLASS } from "@/components/form";
import { EmptyState, Loading, PageHeading } from "@/components/states";
import { ActionError, currentPerson } from "@/lib/core/actions";
import { ROLES, ROLE_LABELS, ROLE_SUMMARIES, can } from "@/lib/core/permissions";
import type { Role } from "@/lib/core/types";
import { backend, useAppData } from "@/lib/data/use-app";
import { cn } from "@/lib/utils";

export function RolesView() {
  const snapshot = useAppData();
  if (!snapshot) return <Loading />;
  const { data } = snapshot;
  const viewer = currentPerson(data);

  if (!can(viewer.role, "roles.manage")) {
    return (
      <EmptyState title="Only admins can manage roles">
        {backend.mode === "demo"
          ? "Log out, then log in with the demo admin account."
          : "Ask an admin if you need more rights."}
      </EmptyState>
    );
  }

  const adminCount = data.people.filter((person) => person.role === "admin").length;

  async function assign(personId: string, name: string, role: Role) {
    try {
      await backend.changeRole(personId, role);
      toast.success(`${name} is now ${ROLE_LABELS[role]}.`);
    } catch (error) {
      if (!(error instanceof ActionError)) console.error(error);
      toast.error(error instanceof ActionError ? error.message : "The role was not changed.");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeading title="Roles" eyebrow="Who may do what">
        Choose what each person may do.
      </PageHeading>

      <ul className="divide-y rounded-xl border">
        {data.people.map((person) => {
          const lastAdmin = person.role === "admin" && adminCount === 1;
          return (
            <li key={person.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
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
              <select
                aria-label={`Role of ${person.name}`}
                className={cn(SELECT_CLASS, "w-auto")}
                value={person.role}
                disabled={lastAdmin}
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

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">What each role may do</h2>
        <dl className="space-y-2 text-sm">
          {ROLES.map((role) => (
            <div key={role}>
              <dt className="font-medium">{ROLE_LABELS[role]}</dt>
              <dd className="text-muted-foreground">{ROLE_SUMMARIES[role]}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-muted-foreground">These permissions are our assumption until START confirms them.</p>
      </section>
    </div>
  );
}
