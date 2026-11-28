"use client";

import { useId, useState } from "react";
import {
  CalendarDaysIcon,
  CheckIcon,
  ChevronDownIcon,
  MailIcon,
  MapPinIcon,
  MegaphoneIcon,
  PencilIcon,
  RepeatIcon,
  Trash2Icon,
  UsersIcon,
} from "lucide-react";
import { toast } from "sonner";
import { CalendarButtons } from "@/components/events/calendar-buttons";
import { EventDialog } from "@/components/events/event-form";
import { HandoverSection } from "@/components/events/handover";
import { CopyBlock } from "@/components/copy-block";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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
import { berlinToday, formatDate, formatTimeRange } from "@/lib/core/dates";
import { confirmationEmail, type Email } from "@/lib/core/email";
import { can, canEditEvent } from "@/lib/core/permissions";
import type { AppData, EventItem } from "@/lib/core/types";
import { isWebLink } from "@/lib/core/validation";
import { writeMessages } from "@/lib/event-helper/messages";
import { backend, useAppData } from "@/lib/data/use-app";
import { cn } from "@/lib/utils";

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

export function EventCard({ event, data }: { event: EventItem; data: AppData }) {
  const me = currentPerson(data);
  const address = useAppData()?.email ?? "your account email";
  const [expanded, setExpanded] = useState(false);
  const [dialog, setDialog] = useState<"edit" | "email" | "delete" | "messages" | "again" | null>(null);
  const [busy, setBusy] = useState(false);
  const detailsId = useId();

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
    <Card size="sm">
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 font-medium">
            <button
              type="button"
              className="text-left break-words underline-offset-4 hover:underline"
              aria-expanded={expanded}
              aria-controls={detailsId}
              onClick={() => setExpanded(!expanded)}
            >
              {event.title}
            </button>
          </h3>
          <Badge variant="outline" className="shrink-0">
            {event.visibility === "public" ? "Public" : "Members only"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="space-y-1 text-muted-foreground">
          <p className="flex items-center gap-2">
            <CalendarDaysIcon className="size-4 shrink-0" aria-hidden />
            {formatDate(event.date)}, {formatTimeRange(event.startTime, event.endTime)}
          </p>
          <p className="flex items-center gap-2">
            <MapPinIcon className="size-4 shrink-0" aria-hidden />
            <span className="break-words">{event.place}</span>
          </p>
          <p className="flex items-center gap-2" aria-live="polite">
            <UsersIcon className="size-4 shrink-0" aria-hidden />
            {goingText(event.rsvps.length, enrolled, past)}
          </p>
        </div>

        {expanded ? (
          <div id={detailsId} className="space-y-2 border-t pt-2">
            <p className="break-words whitespace-pre-line">{event.description || "No description yet."}</p>
            <p className="text-muted-foreground">
              {event.createdBy ? `Organised by ${personName(data, event.createdBy)}. ` : ""}
              Times are Nuremberg time.
              {event.endTime ? "" : " No end time given."}
            </p>
            {event.link && isWebLink(event.link) ? (
              <p>
                <span className="text-muted-foreground">Link: </span>
                <a
                  href={event.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-all text-primary underline underline-offset-4"
                >
                  {event.link}
                </a>
              </p>
            ) : null}
            {past ? null : <CalendarButtons event={event} />}
            {mayAnnounce ? (
              <Button variant="outline" className="h-10" onClick={() => setDialog("messages")}>
                <MegaphoneIcon />
                Announcement messages
              </Button>
            ) : null}
            <HandoverSection event={event} data={data} />
            {mayEdit || mayDelete || enrolled ? (
              <div className="flex flex-wrap gap-2">
                {enrolled ? (
                  <Button variant="outline" className="h-10" onClick={() => setDialog("email")}>
                    <MailIcon />
                    View confirmation email
                  </Button>
                ) : null}
                {mayEdit ? (
                  <Button variant="outline" className="h-10" onClick={() => setDialog("edit")}>
                    <PencilIcon />
                    Edit event
                  </Button>
                ) : null}
                {mayDelete ? (
                  <Button variant="destructive" className="h-10" onClick={() => setDialog("delete")}>
                    <Trash2Icon />
                    Delete
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Button
            variant="ghost"
            className="h-10"
            aria-expanded={expanded}
            aria-controls={detailsId}
            onClick={() => setExpanded(!expanded)}
          >
            <ChevronDownIcon className={cn("transition-transform", expanded && "rotate-180")} />
            {expanded ? "Hide details" : "Show details"}
          </Button>
          {past ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <p className="text-muted-foreground">This event has ended</p>
              {mayRerun ? (
                <Button className="cta-sweep h-10" onClick={() => setDialog("again")}>
                  <RepeatIcon />
                  Run it again
                </Button>
              ) : null}
            </div>
          ) : enrolled ? (
            <div className="flex items-center gap-2">
              <p className="flex items-center gap-1 font-medium text-primary">
                <CheckIcon className="size-4" aria-hidden />
                You are enrolled
              </p>
              <Button variant="outline" className="h-10" disabled={busy} onClick={() => enrol(false)}>
                Cancel
              </Button>
            </div>
          ) : (
            <Button className="h-10" disabled={busy} onClick={() => enrol(true)}>
              {busy ? "Enrolling…" : "Enrol me"}
            </Button>
          )}
        </div>
      </CardContent>

      {mayEdit ? <EventDialog event={event} open={dialog === "edit"} onOpenChange={(o) => !o && close()} /> : null}
      <EmailDialog
        email={confirmationEmail(event, me.name, address)}
        event={event}
        open={dialog === "email"}
        onClose={close}
      />
      {mayAnnounce ? <MessagesDialog event={event} open={dialog === "messages"} onClose={close} /> : null}
      {mayRerun ? (
        <EventDialog event={null} template={event} open={dialog === "again"} onOpenChange={(o) => !o && close()} />
      ) : null}
      {mayDelete ? <DeleteDialog event={event} open={dialog === "delete"} onClose={close} /> : null}
    </Card>
  );
}
