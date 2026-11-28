"use client";

// The pop-ups opened from the sidebar.
import { useState } from "react";
import { toast } from "sonner";
import { Field, FormError, useSubmit } from "@/components/form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ROLE_LABELS } from "@/lib/core/permissions";
import type { Person } from "@/lib/core/types";
import { LIMITS } from "@/lib/core/validation";
import { backend } from "@/lib/data/use-app";

interface DialogState {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function ProfileForm({ person, email, onDone }: { person: Person; email: string | null; onDone: () => void }) {
  const [name, setName] = useState(person.name);
  const [about, setAbout] = useState(person.about ?? "");
  const { busy, error, onSubmit } = useSubmit(async () => {
    await backend.updateProfile({ name, about });
    toast.success("Profile saved.");
    onDone();
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field id="profile-name" label="Name">
        <Input
          id="profile-name"
          className="h-10"
          value={name}
          maxLength={LIMITS.name}
          required
          autoComplete="off"
          onChange={(event) => setName(event.target.value)}
        />
      </Field>
      <Field id="profile-about" label="About you (optional)">
        <Textarea
          id="profile-about"
          value={about}
          maxLength={LIMITS.about}
          onChange={(event) => setAbout(event.target.value)}
        />
      </Field>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Role</dt>
        <dd>{ROLE_LABELS[person.role]} (only an admin can change it)</dd>
        {email ? (
          <>
            <dt className="text-muted-foreground">Email</dt>
            <dd className="break-all">{email}</dd>
          </>
        ) : null}
      </dl>
      <FormError message={error} />
      <Button type="submit" className="h-10 w-full" disabled={busy}>
        {busy ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}

export function ProfileDialog({
  person,
  email,
  open,
  onOpenChange,
}: DialogState & { person: Person; email: string | null }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl p-7 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>Other people see your name. Please use made-up details in this demo.</DialogDescription>
        </DialogHeader>
        <ProfileForm person={person} email={email} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

export function ResetDialog({ open, onOpenChange }: DialogState) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl p-7">
        <DialogHeader>
          <DialogTitle>Reset the demo?</DialogTitle>
          <DialogDescription>Everything saved in this browser is replaced with the sample data.</DialogDescription>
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
              if (backend.mode !== "demo") return;
              backend.reset();
              onOpenChange(false);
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
