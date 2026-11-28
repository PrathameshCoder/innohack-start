"use client";

// "Run it again": what organisers learned stays with the event and travels to the
// next run. Organisers only; participants never see it. Local demo only.
import { useState } from "react";
import { PencilLineIcon } from "lucide-react";
import { toast } from "sonner";
import { Field, FormError, useSubmit } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { currentPerson } from "@/lib/core/actions";
import { formatDate } from "@/lib/core/dates";
import { saveHandover } from "@/lib/core/features";
import { can, canEditEvent } from "@/lib/core/permissions";
import type { AppData, EventItem, Handover } from "@/lib/core/types";
import { ActionError, LIMITS } from "@/lib/core/validation";
import { backend } from "@/lib/data/use-app";

const EMPTY: Handover = { worked: "", change: "", checklist: [] };

export function Lessons({ handover, title }: { handover: Handover; title: string }) {
  if (!handover.worked && !handover.change) return null;
  return (
    <div className="space-y-1 rounded-2xl border border-brand-mint/40 bg-muted p-3">
      <p className="font-semibold text-brand-mint">{title}</p>
      {handover.worked ? (
        <p className="break-words whitespace-pre-line">
          <span className="text-muted-foreground">What worked: </span>
          {handover.worked}
        </p>
      ) : null}
      {handover.change ? (
        <p className="break-words whitespace-pre-line">
          <span className="text-muted-foreground">Change next time: </span>
          {handover.change}
        </p>
      ) : null}
    </div>
  );
}

function HandoverForm({ event, onDone }: { event: EventItem; onDone: () => void }) {
  const old = event.handover ?? EMPTY;
  const [worked, setWorked] = useState(old.worked);
  const [change, setChange] = useState(old.change);
  const [steps, setSteps] = useState(old.checklist.map((item) => item.text).join("\n"));
  const { busy, error, onSubmit } = useSubmit(async () => {
    if (backend.mode !== "demo") return;
    const checklist = steps.split("\n").map((text) => ({
      text: text.trim(),
      done: old.checklist.some((item) => item.text === text.trim() && item.done),
    }));
    await backend.change((data) => saveHandover(data, event.id, { worked, change, checklist }));
    toast.success("Handover saved.");
    onDone();
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field id="handover-worked" label="What worked">
        <Textarea
          id="handover-worked"
          value={worked}
          maxLength={LIMITS.note}
          onChange={(e) => setWorked(e.target.value)}
        />
      </Field>
      <Field id="handover-change" label="What to change next time">
        <Textarea
          id="handover-change"
          value={change}
          maxLength={LIMITS.note}
          onChange={(e) => setChange(e.target.value)}
        />
      </Field>
      <Field id="handover-steps" label="Checklist, one step per line">
        <Textarea id="handover-steps" className="min-h-28" value={steps} onChange={(e) => setSteps(e.target.value)} />
      </Field>
      <FormError message={error} />
      <Button type="submit" className="h-10 w-full" disabled={busy}>
        {busy ? "Saving…" : "Save handover"}
      </Button>
    </form>
  );
}

export function HandoverSection({ event, data }: { event: EventItem; data: AppData }) {
  const [editing, setEditing] = useState(false);
  const me = currentPerson(data);
  if (backend.mode !== "demo" || !can(me.role, "handover.view")) return null;

  const source = event.copiedFrom ? data.events.find((e) => e.id === event.copiedFrom) : undefined;
  const mayWrite = canEditEvent(me, event);
  const handover = event.handover ?? EMPTY;
  const done = handover.checklist.filter((item) => item.done).length;

  function tick(index: number, value: boolean) {
    if (backend.mode !== "demo") return;
    const checklist = handover.checklist.map((item, i) => (i === index ? { ...item, done: value } : item));
    backend
      .change((d) => saveHandover(d, event.id, { ...handover, checklist }))
      .catch((error: Error) => toast.error(error instanceof ActionError ? error.message : "Not saved."));
  }

  if (!mayWrite && !event.handover && !source?.handover) return null;

  return (
    <section className="space-y-2 border-t pt-3" aria-label="Handover">
      <p className="flex items-center gap-2 font-semibold">
        <span className="glow-dot" aria-hidden />
        Handover for organisers
      </p>
      {source?.handover ? (
        <Lessons handover={source.handover} title={`Lessons from ${formatDate(source.date)}`} />
      ) : null}
      <Lessons handover={handover} title="Notes from this run" />
      {handover.checklist.length > 0 ? (
        <fieldset className="space-y-1">
          <legend className="text-muted-foreground">
            Checklist: {done} of {handover.checklist.length} done
          </legend>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-brand-mint transition-all duration-500"
              style={{ width: `${(done / handover.checklist.length) * 100}%` }}
            />
          </div>
          {handover.checklist.map((item, index) => (
            <label key={`${index}-${item.text}`} className="flex min-h-9 items-center gap-3">
              <input
                type="checkbox"
                className="size-5 accent-[var(--brand-mint)]"
                checked={item.done}
                disabled={!mayWrite}
                onChange={(e) => tick(index, e.target.checked)}
              />
              <span className="break-words">{item.text}</span>
            </label>
          ))}
        </fieldset>
      ) : null}
      {mayWrite ? (
        <Button variant="outline" className="h-10" onClick={() => setEditing(true)}>
          <PencilLineIcon />
          {event.handover ? "Edit handover" : "Write handover"}
        </Button>
      ) : null}
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Handover: {event.title}</DialogTitle>
            <DialogDescription>
              For whoever runs this next. Write roles, such as “venue contact”, not names or personal details.
            </DialogDescription>
          </DialogHeader>
          <HandoverForm event={event} onDone={() => setEditing(false)} />
        </DialogContent>
      </Dialog>
    </section>
  );
}
