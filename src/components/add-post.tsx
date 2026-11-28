"use client";

import { useState } from "react";
import { PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { Field, FormError, SELECT_CLASS, useSubmit } from "@/components/form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { KIND_LABELS, POST_KINDS, canCreate } from "@/lib/core/permissions";
import type { PostKind, Role } from "@/lib/core/types";
import { LIMITS } from "@/lib/core/validation";
import { backend } from "@/lib/data/use-app";

function PostForm({ kinds, onDone }: { kinds: PostKind[]; onDone: () => void }) {
  const [kind, setKind] = useState<PostKind>(kinds[0]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const { busy, error, onSubmit } = useSubmit(async () => {
    await backend.createPost({ kind, title, body });
    toast.success(`${KIND_LABELS[kind]} published.`);
    onDone();
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field id="post-kind" label="Type">
        <select
          id="post-kind"
          className={SELECT_CLASS}
          value={kind}
          onChange={(event) => setKind(event.target.value as PostKind)}
        >
          {kinds.map((option) => (
            <option key={option} value={option}>
              {KIND_LABELS[option]}
            </option>
          ))}
        </select>
      </Field>
      {kinds.length < POST_KINDS.length ? (
        <p className="text-xs text-muted-foreground">
          Participants can ask questions. Members and admins can also write posts and announcements.
        </p>
      ) : null}
      <Field id="post-title" label="Title">
        <Input
          id="post-title"
          className="h-10"
          value={title}
          maxLength={LIMITS.title}
          required
          onChange={(event) => setTitle(event.target.value)}
        />
      </Field>
      <Field id="post-body" label="Message">
        <Textarea
          id="post-body"
          className="min-h-28"
          value={body}
          maxLength={LIMITS.body}
          required
          onChange={(event) => setBody(event.target.value)}
        />
      </Field>
      <FormError message={error} />
      <Button type="submit" className="h-10 w-full" disabled={busy}>
        {busy ? "Publishing…" : "Publish"}
      </Button>
    </form>
  );
}

export function AddPostButton({ role }: { role: Role }) {
  const [open, setOpen] = useState(false);
  const kinds = POST_KINDS.filter((kind) => canCreate(role, kind));
  if (kinds.length === 0) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="h-12 shrink-0 rounded-full px-6">
          <PlusIcon />
          Add post
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl p-7 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add post</DialogTitle>
          <DialogDescription>Choose a type, then write your title and message.</DialogDescription>
        </DialogHeader>
        <PostForm kinds={kinds} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
