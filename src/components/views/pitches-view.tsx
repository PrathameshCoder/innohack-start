"use client";

// Pitch room: teams prepare a pitch, members give structured feedback.
import { useState } from "react";
import { MessageSquarePlusIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { Field, FormError, SELECT_CLASS, useSubmit } from "@/components/form";
import { EmptyState, Loading, PageHeading } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { currentPerson, personName } from "@/lib/core/actions";
import {
  PREP_ITEMS,
  SCORES,
  averageScores,
  createPitch,
  deletePitch,
  giveFeedback,
  setPrep,
  visiblePitches,
} from "@/lib/core/features";
import { can } from "@/lib/core/permissions";
import type { AppData, Pitch, PitchStage } from "@/lib/core/types";
import { ActionError, LIMITS, STAGES, type FeedbackInput, type PitchInput } from "@/lib/core/validation";
import { backend, useAppData } from "@/lib/data/use-app";

type Update = (data: AppData, newId: string) => AppData;

function run(update: Update, done?: string) {
  if (backend.mode !== "demo") return;
  backend.change(update).then(
    () => done && toast.success(done),
    (error: Error) => toast.error(error instanceof ActionError ? error.message : "That did not work."),
  );
}

function PitchForm({ onDone }: { onDone: () => void }) {
  const [input, setInput] = useState<PitchInput>({ team: "", oneLiner: "", problem: "", stage: "idea" });
  const set = (change: Partial<PitchInput>) => setInput((old) => ({ ...old, ...change }));
  const { busy, error, onSubmit } = useSubmit(async () => {
    if (backend.mode !== "demo") return;
    await backend.change((data, id) => createPitch(data, input, id));
    toast.success("Pitch posted.");
    onDone();
  });
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field id="pitch-team" label="Team name">
        <Input
          id="pitch-team"
          className="h-10"
          required
          maxLength={LIMITS.team}
          value={input.team}
          onChange={(e) => set({ team: e.target.value })}
        />
      </Field>
      <Field id="pitch-line" label="Your idea in one sentence">
        <Input
          id="pitch-line"
          className="h-10"
          required
          maxLength={LIMITS.oneLiner}
          value={input.oneLiner}
          onChange={(e) => set({ oneLiner: e.target.value })}
        />
      </Field>
      <Field id="pitch-problem" label="Which problem does it solve?">
        <Textarea
          id="pitch-problem"
          required
          maxLength={LIMITS.note}
          value={input.problem}
          onChange={(e) => set({ problem: e.target.value })}
        />
      </Field>
      <Field id="pitch-stage" label="Stage">
        <select
          id="pitch-stage"
          className={SELECT_CLASS}
          value={input.stage}
          onChange={(e) => set({ stage: e.target.value as PitchStage })}
        >
          {Object.entries(STAGES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <FormError message={error} />
      <Button type="submit" className="h-10 w-full" disabled={busy}>
        {busy ? "Posting…" : "Post pitch"}
      </Button>
    </form>
  );
}

function FeedbackForm({ pitch, onDone }: { pitch: Pitch; onDone: () => void }) {
  const [input, setInput] = useState<FeedbackInput>({
    problem: 0,
    solution: 0,
    delivery: 0,
    strength: "",
    improve: "",
  });
  const set = (change: Partial<FeedbackInput>) => setInput((old) => ({ ...old, ...change }));
  const { busy, error, onSubmit } = useSubmit(async () => {
    if (backend.mode !== "demo") return;
    await backend.change((data, id) => giveFeedback(data, pitch.id, input, id));
    toast.success("Feedback sent to the team.");
    onDone();
  });
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {SCORES.map(([key, label]) => (
        <fieldset key={key}>
          <legend className="mb-1 text-sm font-medium">{label} (1 low, 5 high)</legend>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((score) => (
              <label
                key={score}
                className="flex h-10 cursor-pointer items-center justify-center rounded-full border font-semibold transition has-checked:border-brand-mint has-checked:bg-brand-mint/20 has-focus-visible:ring-2 has-focus-visible:ring-ring"
              >
                <input
                  type="radio"
                  className="sr-only"
                  name={key}
                  required
                  checked={input[key] === score}
                  onChange={() => set({ [key]: score })}
                />
                {score}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <Field id="feedback-strength" label="What is strong">
        <Textarea
          id="feedback-strength"
          required
          maxLength={LIMITS.note}
          value={input.strength}
          onChange={(e) => set({ strength: e.target.value })}
        />
      </Field>
      <Field id="feedback-improve" label="What to improve">
        <Textarea
          id="feedback-improve"
          required
          maxLength={LIMITS.note}
          value={input.improve}
          onChange={(e) => set({ improve: e.target.value })}
        />
      </Field>
      <FormError message={error} />
      <Button type="submit" className="h-10 w-full" disabled={busy}>
        {busy ? "Sending…" : "Send feedback"}
      </Button>
    </form>
  );
}

function PitchCard({ pitch, data }: { pitch: Pitch; data: AppData }) {
  const [dialog, setDialog] = useState<"feedback" | "delete" | null>(null);
  const me = currentPerson(data);
  const own = pitch.authorId === me.id;
  const mayEdit = can(me.role, "pitch.edit", { own });
  const mayReview = can(me.role, "pitch.feedback", { own });
  const reviewed = pitch.feedback.some((f) => f.authorId === me.id);
  const average = averageScores(pitch);
  const ready = PREP_ITEMS.filter((item) => pitch.ready.includes(item)).length;

  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-xl font-bold break-words">{pitch.team}</h2>
          <Badge variant="secondary" className="shrink-0">
            {STAGES[pitch.stage]}
          </Badge>
        </div>
        <p className="text-base font-medium break-words text-brand-cyan">{pitch.oneLiner}</p>
        <p className="break-words whitespace-pre-line text-muted-foreground">{pitch.problem}</p>
        <p className="text-xs text-muted-foreground">Posted by {personName(data, pitch.authorId)}</p>

        <details className="rounded-2xl border p-3">
          <summary className="cursor-pointer font-semibold">
            Ready to pitch: {ready} of {PREP_ITEMS.length}
          </summary>
          <div className="mt-2 space-y-1">
            {PREP_ITEMS.map((item) => (
              <label key={item} className="flex min-h-9 items-center gap-3">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-[var(--brand-mint)]"
                  checked={pitch.ready.includes(item)}
                  disabled={!mayEdit}
                  onChange={(e) => run((d) => setPrep(d, pitch.id, item, e.target.checked))}
                />
                {item}
              </label>
            ))}
          </div>
        </details>
        <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div
            className="h-full rounded-full bg-linear-to-r from-brand-cyan to-brand-mint transition-all duration-700"
            style={{ width: `${(ready / PREP_ITEMS.length) * 100}%` }}
          />
        </div>

        {average ? (
          <dl className="grid grid-cols-3 gap-2">
            {SCORES.map(([key, label]) => (
              <div key={key} className="rounded-2xl border bg-muted p-2 text-center">
                <dd className="text-xl font-bold text-brand-mint">{average[key]}</dd>
                <dt className="text-[0.65rem] text-muted-foreground">{label}</dt>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-muted-foreground">No feedback yet.</p>
        )}
        {pitch.feedback.length > 0 ? (
          <ul className="space-y-2">
            {pitch.feedback.map((f) => (
              <li key={f.id} className="border-l-2 border-brand-lilac pl-3">
                <p className="text-xs text-muted-foreground">{personName(data, f.authorId)}</p>
                <p className="break-words">
                  <span className="font-semibold">Strong:</span> {f.strength}
                </p>
                <p className="break-words">
                  <span className="font-semibold">Improve:</span> {f.improve}
                </p>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {mayReview ? (
            <Button className="h-10" onClick={() => setDialog("feedback")}>
              <MessageSquarePlusIcon />
              {reviewed ? "Replace my feedback" : "Give feedback"}
            </Button>
          ) : null}
          {mayEdit ? (
            <Button variant="destructive" className="h-10" onClick={() => setDialog("delete")}>
              <Trash2Icon />
              Delete
            </Button>
          ) : null}
        </div>
      </CardContent>

      <Dialog open={dialog === "feedback"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Feedback for {pitch.team}</DialogTitle>
            <DialogDescription>Be specific and kind. The team and members can read it.</DialogDescription>
          </DialogHeader>
          <FeedbackForm pitch={pitch} onDone={() => setDialog(null)} />
        </DialogContent>
      </Dialog>
      <Dialog open={dialog === "delete"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this pitch?</DialogTitle>
            <DialogDescription>“{pitch.team}” and its feedback are removed.</DialogDescription>
          </DialogHeader>
          <Button
            variant="destructive"
            className="h-10"
            onClick={() => {
              setDialog(null);
              run((d) => deletePitch(d, pitch.id), "Pitch deleted.");
            }}
          >
            Delete pitch
          </Button>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

export function PitchesView() {
  const snapshot = useAppData();
  const [adding, setAdding] = useState(false);
  if (!snapshot) return <Loading />;
  if (backend.mode !== "demo") {
    return <EmptyState title="Only in the local demo">The pitch room has no database tables yet.</EmptyState>;
  }
  const { data } = snapshot;
  const { role } = currentPerson(data);
  const pitches = visiblePitches(data);

  return (
    <div className="space-y-4">
      <PageHeading title="Pitch room" eyebrow="Practise before the stage">
        Prepare for a pitch competition such as Road to START Summit.{" "}
        {role === "participant" ? "You see your own pitches." : "You see every team’s pitch."} The preparation list is
        our suggestion, not official competition rules.
      </PageHeading>
      <Button className="cta-sweep h-11" onClick={() => setAdding(true)}>
        <PlusIcon />
        Post a pitch
      </Button>
      <div className="stagger space-y-3">
        {pitches.length === 0 ? (
          <EmptyState title="No pitch yet">Press “Post a pitch” to start preparing.</EmptyState>
        ) : (
          pitches.map((pitch) => <PitchCard key={pitch.id} pitch={pitch} data={data} />)
        )}
      </div>
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Post a pitch</DialogTitle>
            <DialogDescription>Use made-up details in this demo.</DialogDescription>
          </DialogHeader>
          <PitchForm onDone={() => setAdding(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
