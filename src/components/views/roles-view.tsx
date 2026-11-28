"use client";

import { toast } from "sonner";
import { EmptyState, Loading, PageHeading } from "@/components/states";
import { ActionError, changeRole, currentPerson } from "@/lib/core/actions";
import { ROLES, ROLE_LABELS, ROLE_SUMMARIES, can } from "@/lib/core/permissions";
import type { Role } from "@/lib/core/types";
import { updateData, useAppData } from "@/lib/data/use-app-data";

export function RolesView() {
  const snapshot = useAppData();
  if (!snapshot) return <Loading />;
  const { data } = snapshot;
  const viewer = currentPerson(data);

  if (!can(viewer.role, "roles.manage")) {
    return (
      <EmptyState title="Only admins can manage roles">
        Pick an admin under “Viewing as” to open this page.
      </EmptyState>
    );
  }

  const adminCount = data.people.filter((person) => person.role === "admin").length;

  function assign(personId: string, name: string, role: Role) {
    try {
      updateData((current) => changeRole(current, personId, role));
      toast.success(`${name} is now ${ROLE_LABELS[role]}.`);
    } catch (error) {
      if (!(error instanceof ActionError)) throw error;
      toast.error(error.message);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeading title="Roles">Choose what each sample person may do.</PageHeading>

      <ul className="divide-y rounded-xl border">
        {data.people.map((person) => {
          const lastAdmin = person.role === "admin" && adminCount === 1;
          return (
            <li key={person.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
              <div>
                <p className="font-medium">
                  {person.name}
                  {person.id === viewer.id ? " (you)" : ""}
                </p>
                {lastAdmin ? (
                  <p className="text-xs text-muted-foreground">The only admin. Make someone else admin first.</p>
                ) : null}
              </div>
              <select
                aria-label={`Role of ${person.name}`}
                className="h-10 rounded-lg border border-input bg-background px-2 text-base disabled:opacity-60 md:text-sm"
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
        <p className="text-sm text-muted-foreground">
          These permissions are our assumption until START confirms them.
        </p>
      </section>
    </div>
  );
}
