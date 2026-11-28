"use client";

import { useState } from "react";
import { CheckIcon, MailIcon, MegaphoneIcon, PencilIcon, RepeatIcon, Trash2Icon, UsersIcon } from "lucide-react";
import { toast } from "sonner";
import { CalendarButtons } from "@/components/events/calendar-buttons";
import { EventDialog } from "@/components/events/event-form";
import { HandoverSection } from "@/components/events/handover";
import { CopyBlock } from "@/components/copy-block";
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
import { ActionError, currentPerson, personName } from "@/lib/core/actions";
import { berlinToday } from "@/lib/core/dates";
import { confirmationEmail, type Email } from "@/lib/core/email";
import { can, canEditEvent } from "@/lib/core/permissions";
import type { AppData, EventItem } from "@/lib/core/types";
import { writeMessages } from "@/lib/event-helper/messages";
import { backend, useAppData } from "@/lib/data/use-app";

function goingText(count: number, includingYou: boolean, past: boolean): string {
  if (count === 0) return past ? "No one enrolled" : "No one is going yet";
  const people = count === 1 ? "1 person" : `${count} people`;
  const verb = past ? "enrolled" : count === 1 ? "is going" : "are going";
  return `${people} ${verb}${includingYou ? ", including you" : ""}`;
}

function showProblem(error: unknown) {
  if (!(error instanceof ActionError)) console.error(error);
  toast.error(error instanceof ActionError ? error.message : "That did not work. Please try again.");
}

function EmailDialog({
  email,
  event,
  open,
  onClose,
}: {
  email: Email;
  event: EventItem;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>You are in</DialogTitle>
          <DialogDescription>
            <strong>Simulated email. Nothing was sent.</strong> This demo has no mail service. This is what the
            confirmation would say.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 rounded-lg border bg-background p-3">
          <p className="break-all">
            <span className="text-muted-foreground">To: </span>
            {email.to}
          </p>
          <p className="break-words">
            <span className="text-muted-foreground">Subject: </span>
            {email.subject}
          </p>
          <p className="border-t pt-2 break-words whitespace-pre-line">{email.body}</p>
        </div>
        <CalendarButtons event={event} />
        <DialogFooter>
          <DialogClose asChild>
            <Button className="h-10">Close</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog({ event, open, onClose }: { event: EventItem; open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete this event?</DialogTitle>
          <DialogDescription>“{event.title}” and its list of people going are removed.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" className="h-10">
              Cancel
            </Button>
          </DialogClose>
          <Button
            variant="destructive"
            className="h-10"
            onClick={() => {
              onClose();
              backend.deleteEvent(event.id).then(() => toast.success("Event deleted."), showProblem);
            }}
          >
            Delete event
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MessagesDialog({ event, open, onClose }: { event: EventItem; open: boolean; onClose: () => void }) {
  const messages = writeMessages(event);
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Announce this event</DialogTitle>
          <DialogDescription>
            Filled from the event’s facts. Simulated helper, no live AI. Nothing is sent.
          </DialogDescription>
        </DialogHeader>
        <CopyBlock title="WhatsApp message" text={messages.whatsapp} />
        <CopyBlock title="email" text={`Subject: ${messages.email.subject}\n\n${messages.email.body}`} />
        <CopyBlock title="social caption" text={messages.caption} />
      </DialogContent>
    </Dialog>
  );
}

// Event behaviour is shared by every discovery card through the details dialog.
export function EventControls({ event, data }: { event: EventItem; data: AppData }) {
  const me = currentPerson(data);
  const address = useAppData()?.email ?? "your account email";
  const [dialog, setDialog] = useState<"edit" | "email" | "delete" | "messages" | "again" | null>(null);
  const [busy, setBusy] = useState(false);
  const enrolled = event.rsvps.includes(me.id);
  const past = event.date < berlinToday();
  const mayEdit = canEditEvent(me, event);
  const mayDelete = can(me.role, "event.delete");
  const mayRerun = backend.mode === "demo" && can(me.role, "event.create") && can(me.role, "handover.view");
  const mayAnnounce = can(me.role, "helper.use") && !past;
  const close = () => setDialog(null);

  async function enrol(going: boolean) {
    setBusy(true);
    try {
      await backend.setEnrolled(event.id, going);
      if (going) setDialog("email");
      else toast.success("You are no longer enrolled.");
    } catch (error) {
      showProblem(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5 border-t pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
          <UsersIcon className="size-4" />
          {goingText(event.rsvps.length, enrolled, past)}
        </p>
        {past ? (
          <span className="rounded-full bg-muted px-3 py-1 text-sm text-muted-foreground">This event has ended</span>
        ) : enrolled ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5 text-sm font-medium text-primary">
              <CheckIcon className="size-4" />
              You are enrolled
            </span>
            <Button variant="outline" className="rounded-full" disabled={busy} onClick={() => enrol(false)}>
              Cancel enrolment
            </Button>
          </div>
        ) : (
          <Button className="rounded-full px-6" disabled={busy} onClick={() => enrol(true)}>
            {busy ? "Enrolling…" : "Enrol me"}
          </Button>
        )}
      </div>
      {event.createdBy ? (
        <p className="text-sm text-muted-foreground">Organised by {personName(data, event.createdBy)}.</p>
      ) : null}
      {!past ? <CalendarButtons event={event} /> : null}
      <div className="flex flex-wrap gap-2">
        {enrolled ? (
          <Button variant="outline" className="rounded-full" onClick={() => setDialog("email")}>
            <MailIcon />
            View confirmation email
          </Button>
        ) : null}
        {mayAnnounce ? (
          <Button variant="outline" className="rounded-full" onClick={() => setDialog("messages")}>
            <MegaphoneIcon />
            Announcement messages
          </Button>
        ) : null}
        {mayEdit ? (
          <Button variant="outline" className="rounded-full" onClick={() => setDialog("edit")}>
            <PencilIcon />
            Edit event
          </Button>
        ) : null}
        {mayDelete ? (
          <Button variant="destructive" className="rounded-full" onClick={() => setDialog("delete")}>
            <Trash2Icon />
            Delete event
          </Button>
        ) : null}
        {past && mayRerun ? (
          <Button className="rounded-full" onClick={() => setDialog("again")}>
            <RepeatIcon />
            Run it again
          </Button>
        ) : null}
      </div>
      <HandoverSection event={event} data={data} />
      {mayEdit ? (
        <EventDialog event={event} open={dialog === "edit"} onOpenChange={(open) => !open && close()} />
      ) : null}
      <EmailDialog
        email={confirmationEmail(event, me.name, address)}
        event={event}
        open={dialog === "email"}
        onClose={close}
      />
      {mayAnnounce ? <MessagesDialog event={event} open={dialog === "messages"} onClose={close} /> : null}
      {mayRerun ? (
        <EventDialog
          event={null}
          template={event}
          open={dialog === "again"}
          onOpenChange={(open) => !open && close()}
        />
      ) : null}
      {mayDelete ? <DeleteDialog event={event} open={dialog === "delete"} onClose={close} /> : null}
    </div>
  );
}
