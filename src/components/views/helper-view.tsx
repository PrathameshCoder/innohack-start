"use client";

// Event helper: paste notes, check the facts, publish, copy the messages.
import { useState } from "react";
import Link from "next/link";
import { CopyIcon } from "lucide-react";
import { toast } from "sonner";
import { Field, FormError, SELECT_CLASS, useSubmit } from "@/components/form";
import { EmptyState, Loading, PageHeading } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { currentPerson } from "@/lib/core/actions";
import { can } from "@/lib/core/permissions";
import type { Visibility } from "@/lib/core/types";
import { ActionError, LIMITS, cleanEvent, type EventInput } from "@/lib/core/validation";
import { backend, useAppData } from "@/lib/data/use-app";
import { SUPPORTED_FORMATS, extractEvent, type FactName, type Flag, type Issue } from "@/lib/event-helper/extract";
import { writeMessages } from "@/lib/event-helper/messages";

const EXAMPLE = [
  "Title: Pitch Practice Night",
  "Date: Thursday, 17 December 2026",
  "Time: 6-8 pm",
  "Place: Sample Room B, Nuremberg",
  "Link: https://start-hub.invalid/pitch-night",
].join("\n");

const FACT_LABELS: Record<FactName, string> = {
  title: "Title",
  date: "Date",
  startTime: "Start time",
  endTime: "End (optional)",
  place: "Place",
  link: "Link (optional)",
};

const FLAG_LABELS: Record<Flag, string> = { missing: "Missing", unclear: "Please check", optional: "Not given" };
const FLAG_STYLES: Record<Flag, string> = {
  missing: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-100",
  unclear: "bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100",
  optional: "bg-muted text-muted-foreground",
};

interface Draft {
  input: EventInput;
  issues: Issue[];
}

function readNotes(notes: string): Draft {
  const { facts, issues } = extractEvent(notes);
  return {
    issues,
    input: {
      title: facts.title ?? "",
      date: facts.date ?? "",
      startTime: facts.startTime ?? "",
      endTime: facts.endTime,
      place: facts.place ?? "",
      link: facts.link,
      description: "",
      visibility: "members",
    },
  };
}

// The cleaned event when it can be published, otherwise what is still wrong.
function check(input: EventInput): { event: EventInput; problem: null } | { event: null; problem: string } {
  try {
    return { event: cleanEvent(input), problem: null };
  } catch (error) {
    if (!(error instanceof ActionError)) throw error;
    return { event: null, problem: error.message };
  }
}

function CopyBlock({ title, text }: { title: string; text: string }) {
  return (
    <Card size="sm">
      <CardContent className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-medium">{title}</h3>
          <Button
            variant="outline"
            className="h-10"
            aria-label={`Copy the ${title}`}
            onClick={() => {
              // Missing on pages that are not served securely.
              const copy = navigator.clipboard?.writeText(text) ?? Promise.reject(new Error("no clipboard"));
              copy.then(
                () => toast.success(`${title} copied.`),
                () => toast.error("Copying did not work. Select the text and copy it."),
              );
            }}
          >
            <CopyIcon />
            Copy
          </Button>
        </div>
        <pre className="rounded-lg border bg-background p-3 font-sans text-sm break-words whitespace-pre-wrap">
          {text}
        </pre>
      </CardContent>
    </Card>
  );
}

function Review({ draft }: { draft: Draft }) {
  const [input, setInput] = useState(draft.input);
  const [confirmed, setConfirmed] = useState(false);
  const [published, setPublished] = useState(false);
  const set = (change: Partial<EventInput>) => {
    setInput((old) => ({ ...old, ...change }));
    setPublished(false);
  };

  const { event, problem } = check(input);
  const doubts = draft.issues.filter((issue) => issue.flag === "unclear");
  const ready = event !== null && (doubts.length === 0 || confirmed);

  const { busy, error, onSubmit } = useSubmit(async () => {
    if (!ready) return;
    await backend.saveEvent(null, event);
    setPublished(true);
    toast.success("Event published.");
  });

  const field = (fact: FactName, type: "text" | "date" | "time" | "url") => {
    const id = `helper-${fact}`;
    const required = fact !== "endTime" && fact !== "link";
    return (
      <Field id={id} label={FACT_LABELS[fact]}>
        <Input
          id={id}
          type={type}
          className="h-10"
          value={input[fact] ?? ""}
          required={required}
          aria-describedby={`${id}-note`}
          maxLength={fact === "title" ? LIMITS.title : fact === "place" ? LIMITS.place : LIMITS.link}
          onChange={(e) => set({ [fact]: required ? e.target.value : e.target.value || null })}
        />
        <div id={`${id}-note`} className="space-y-1">
          {draft.issues
            .filter((issue) => issue.fact === fact)
            .map((issue) => (
              <p key={issue.message} className="text-sm">
                <Badge className={`mr-2 ${FLAG_STYLES[issue.flag]}`}>{FLAG_LABELS[issue.flag]}</Badge>
                {issue.message}
              </p>
            ))}
        </div>
      </Field>
    );
  };

  const counted = (flag: Flag) => draft.issues.filter((issue) => issue.flag === flag).length;
  const messages = event && ready ? writeMessages(event) : null;

  return (
    <div className="space-y-6">
      <section className="space-y-4" aria-labelledby="check-facts">
        <div>
          <h2 id="check-facts" className="text-lg font-semibold">
            2. Check the facts
          </h2>
          <p role="status" className="text-sm text-muted-foreground">
            From your notes: {counted("missing")} missing, {counted("unclear")} to check. These notes under the fields
            are about the pasted text.
          </p>
        </div>
        <form onSubmit={onSubmit} className="space-y-4">
          {field("title", "text")}
          {field("date", "date")}
          <div className="grid gap-4 sm:grid-cols-2">
            {field("startTime", "time")}
            {field("endTime", "time")}
          </div>
          {field("place", "text")}
          {field("link", "url")}
          <Field id="helper-description" label="Description (optional, shown in the app only)">
            <Textarea
              id="helper-description"
              value={input.description}
              maxLength={LIMITS.description}
              onChange={(e) => set({ description: e.target.value })}
            />
          </Field>
          <Field id="helper-visibility" label="Who can see it">
            <select
              id="helper-visibility"
              className={SELECT_CLASS}
              value={input.visibility}
              onChange={(e) => set({ visibility: e.target.value as Visibility })}
            >
              <option value="members">Members only</option>
              <option value="public">Public</option>
            </select>
          </Field>
          {doubts.length > 0 ? (
            <label className="flex items-start gap-3 rounded-lg border p-3 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 size-5 accent-primary"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />
              I checked the {doubts.length === 1 ? "fact" : `${doubts.length} facts`} marked “Please check”.
            </label>
          ) : null}
          {problem ? <p className="text-sm text-muted-foreground">Before publishing: {problem}</p> : null}
          <FormError message={error} />
          <Button type="submit" className="h-10 w-full" disabled={!ready || busy || published}>
            {busy ? "Publishing…" : published ? "Published" : "Publish event"}
          </Button>
          {published ? (
            <p className="text-sm">
              It is now on the{" "}
              <Link href="/events" className="font-medium text-primary underline underline-offset-4">
                Events page
              </Link>
              . Copy the messages below to announce it.
            </p>
          ) : null}
        </form>
      </section>

      <section className="space-y-3" aria-labelledby="messages">
        <h2 id="messages" className="text-lg font-semibold">
          3. Copy the messages
        </h2>
        {messages ? (
          <>
            <p className="text-sm text-muted-foreground">Nothing is sent from here.</p>
            <CopyBlock title="WhatsApp message" text={messages.whatsapp} />
            <CopyBlock title="email" text={`Subject: ${messages.email.subject}\n\n${messages.email.body}`} />
            <CopyBlock title="social caption" text={messages.caption} />
          </>
        ) : (
          <EmptyState title="No messages yet">
            They appear when title, date, start time and place are filled and anything marked is checked.
          </EmptyState>
        )}
      </section>
    </div>
  );
}

export function HelperView() {
  const snapshot = useAppData();
  const [notes, setNotes] = useState("");
  // The number makes a fresh form each time the notes are read.
  const [draft, setDraft] = useState<(Draft & { number: number }) | null>(null);
  if (!snapshot) return <Loading />;

  if (!can(currentPerson(snapshot.data).role, "helper.use")) {
    return <EmptyState title="Only admins can use the event helper">Log in with an admin account.</EmptyState>;
  }

  return (
    <div className="space-y-6">
      <div>
        <PageHeading title="Event helper">Paste event notes, check the facts, publish and announce.</PageHeading>
        <Badge className="bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100">
          Simulated helper, no live AI
        </Badge>
      </div>

      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          setDraft({ ...readNotes(notes), number: (draft?.number ?? 0) + 1 });
        }}
      >
        <h2 className="text-lg font-semibold">1. Paste the notes</h2>
        <details className="rounded-lg border p-3 text-sm">
          <summary className="cursor-pointer font-medium">Which note formats it understands</summary>
          <dl className="mt-2 space-y-2">
            {SUPPORTED_FORMATS.map(([name, text]) => (
              <div key={name}>
                <dt className="font-medium">{name}</dt>
                <dd className="text-muted-foreground">{text}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-muted-foreground">
            It reads English and German. It does not understand “next Thursday” or guess a missing year.
          </p>
        </details>
        <Field id="helper-notes" label="Event notes">
          <Textarea
            id="helper-notes"
            className="min-h-40"
            value={notes}
            maxLength={5000}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" className="h-10" disabled={notes.trim() === ""}>
            Read notes
          </Button>
          <Button type="button" variant="outline" className="h-10" onClick={() => setNotes(EXAMPLE)}>
            Use sample notes
          </Button>
        </div>
      </form>

      {draft ? <Review key={draft.number} draft={draft} /> : null}
    </div>
  );
}
