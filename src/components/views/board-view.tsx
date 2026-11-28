"use client";

// Ask and offer: "I need a designer" meets "I can help with pitch decks".
import { useState } from "react";
import { PlusIcon, SparklesIcon } from "lucide-react";
import { toast } from "sonner";
import { Field, FormError, useSubmit } from "@/components/form";
import { EmptyState, Loading, PageHeading } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { currentPerson, personName } from "@/lib/core/actions";
import { createEntry, deleteEntry, findMatches, setEntryOpen, setResponse, visibleEntries } from "@/lib/core/features";
import { can } from "@/lib/core/permissions";
import type { AppData, BoardEntry, EntryKind } from "@/lib/core/types";
import { ActionError, LIMITS, SKILLS, type EntryInput } from "@/lib/core/validation";
import { backend, useAppData } from "@/lib/data/use-app";
import { cn } from "@/lib/utils";

const KIND = {
  ask: { label: "Ask", style: "border-brand-pink/60 bg-brand-pink/10 text-brand-pink", respond: "I can help" },
  offer: { label: "Offer", style: "border-brand-mint/60 bg-brand-mint/10 text-brand-mint", respond: "I’m interested" },
} as const;

type Update = (data: AppData) => AppData;

function run(update: Update, done?: string) {
  if (backend.mode !== "demo") return;
  backend.change(update).then(
    () => done && toast.success(done),
    (error: Error) => toast.error(error instanceof ActionError ? error.message : "That did not work."),
  );
}

function EntryForm({ onDone }: { onDone: () => void }) {
  const [input, setInput] = useState<EntryInput>({ kind: "ask", title: "", details: "", tags: [] });
  const set = (change: Partial<EntryInput>) => setInput((old) => ({ ...old, ...change }));
  const { busy, error, onSubmit } = useSubmit(async () => {
    if (backend.mode !== "demo") return;
    await backend.change((data, id) => createEntry(data, input, id));
    toast.success("Posted. Matches show up under your entry.");
    onDone();
  });
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Ask or offer">
        {(["ask", "offer"] as EntryKind[]).map((kind) => (
          <Button
            key={kind}
            type="button"
            className="h-10"
            variant={input.kind === kind ? "default" : "outline"}
            aria-pressed={input.kind === kind}
            onClick={() => set({ kind })}
          >
            {kind === "ask" ? "I need help" : "I can help"}
          </Button>
        ))}
      </div>
      <Field id="entry-title" label="Title">
        <Input
          id="entry-title"
          className="h-10"
          required
          maxLength={LIMITS.title}
          value={input.title}
          onChange={(e) => set({ title: e.target.value })}
        />
      </Field>
      <Field id="entry-details" label="Details">
        <Textarea
          id="entry-details"
          required
          maxLength={LIMITS.note}
          value={input.details}
          onChange={(e) => set({ details: e.target.value })}
        />
      </Field>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Skills (one to four)</legend>
        <div className="flex flex-wrap gap-2">
          {SKILLS.map((skill) => (
            <label
              key={skill}
              className="flex min-h-9 cursor-pointer items-center rounded-full border px-3 text-sm transition has-checked:border-brand-cyan has-checked:bg-brand-cyan/20 has-focus-visible:ring-2 has-focus-visible:ring-ring"
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={input.tags.includes(skill)}
                onChange={(e) =>
                  set({ tags: e.target.checked ? [...input.tags, skill] : input.tags.filter((t) => t !== skill) })
                }
              />
              {skill}
            </label>
          ))}
        </div>
      </fieldset>
      <FormError message={error} />
      <Button type="submit" className="h-10 w-full" disabled={busy}>
        {busy ? "Posting…" : "Post"}
      </Button>
    </form>
  );
}

function EntryCard({ entry, data }: { entry: BoardEntry; data: AppData }) {
  const me = currentPerson(data);
  const own = entry.authorId === me.id;
  const mayManage = can(me.role, "board.manage", { own });
  const mayRespond = can(me.role, "board.respond", { own }) && entry.open;
  const responded = entry.responses.includes(me.id);
  const matches = findMatches(entry, data.board).slice(0, 3);
  const kind = KIND[entry.kind];

  return (
    <Card className={cn(!entry.open && "opacity-60")}>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className={cn("border", kind.style)}>{kind.label}</Badge>
          {entry.open ? null : <Badge variant="outline">Closed</Badge>}
          <span className="text-xs text-muted-foreground">{personName(data, entry.authorId)}</span>
        </div>
        <h2 className="text-lg font-bold break-words">{entry.title}</h2>
        <p className="break-words whitespace-pre-line text-muted-foreground">{entry.details}</p>
        <ul className="flex flex-wrap gap-2" aria-label="Skills">
          {entry.tags.map((tag) => (
            <li key={tag} className="rounded-full border bg-muted px-3 py-1 text-xs font-medium">
              {tag}
            </li>
          ))}
        </ul>

        {matches.length > 0 ? (
          <div className="rounded-2xl border border-brand-cyan/40 bg-muted p-3">
            <p className="flex items-center gap-2 font-semibold text-brand-cyan">
              <SparklesIcon className="size-4" aria-hidden />
              {entry.kind === "ask" ? "Offers that fit" : "Asks that fit"}
            </p>
            <ul className="mt-1 space-y-1">
              {matches.map((match) => (
                <li key={match.entry.id} className="break-words">
                  <a href={`#${match.entry.id}`} className="underline underline-offset-4">
                    {match.entry.title}
                  </a>{" "}
                  <span className="text-xs text-muted-foreground">
                    {personName(data, match.entry.authorId)}, shared: {match.shared.join(", ")}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {entry.responses.length > 0 ? (
          <p className="text-sm">
            {own || me.role === "admin"
              ? `Answered by: ${entry.responses.map((id) => personName(data, id)).join(", ")}`
              : `${entry.responses.length} ${entry.responses.length === 1 ? "person has" : "people have"} answered${responded ? ", including you" : ""}`}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {mayRespond ? (
            <Button
              className="h-10"
              variant={responded ? "outline" : "default"}
              onClick={() =>
                run(
                  (d) => setResponse(d, entry.id, !responded),
                  responded ? "Answer withdrawn." : "The person who posted can now see your name.",
                )
              }
            >
              {responded ? "Withdraw my answer" : kind.respond}
            </Button>
          ) : null}
          {mayManage ? (
            <>
              <Button
                variant="outline"
                className="h-10"
                onClick={() => run((d) => setEntryOpen(d, entry.id, !entry.open))}
              >
                {entry.open ? "Mark as solved" : "Reopen"}
              </Button>
              <Button
                variant="destructive"
                className="h-10"
                onClick={() => run((d) => deleteEntry(d, entry.id), "Entry deleted.")}
              >
                Delete
              </Button>
            </>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

export function BoardView() {
  const snapshot = useAppData();
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState<EntryKind | "all">("all");
  if (!snapshot) return <Loading />;
  if (backend.mode !== "demo") {
    return <EmptyState title="Only in the local demo">The board has no database tables yet.</EmptyState>;
  }
  const { data } = snapshot;
  const entries = visibleEntries(data).filter((entry) => filter === "all" || entry.kind === filter);

  return (
    <div className="space-y-4">
      <PageHeading title="Ask and offer" eyebrow="Find the missing skill">
        Say what you need or what you can do. Entries that share a skill are matched.
      </PageHeading>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 rounded-full border bg-muted p-1" role="group" aria-label="Show">
          {(["all", "ask", "offer"] as const).map((option) => (
            <Button
              key={option}
              variant={filter === option ? "default" : "ghost"}
              className="h-9"
              aria-pressed={filter === option}
              onClick={() => setFilter(option)}
            >
              {option === "all" ? "All" : option === "ask" ? "Asks" : "Offers"}
            </Button>
          ))}
        </div>
        <Button className="cta-sweep h-11" onClick={() => setAdding(true)}>
          <PlusIcon />
          Post
        </Button>
      </div>
      <div className="stagger space-y-3">
        {entries.length === 0 ? (
          <EmptyState title="Nothing here yet">Press “Post” to add the first entry.</EmptyState>
        ) : (
          entries.map((entry) => (
            <div key={entry.id} id={entry.id} className="scroll-mt-20">
              <EntryCard entry={entry} data={data} />
            </div>
          ))
        )}
      </div>
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Post an ask or offer</DialogTitle>
            <DialogDescription>Use made-up details in this demo.</DialogDescription>
          </DialogHeader>
          <EntryForm onDone={() => setAdding(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
