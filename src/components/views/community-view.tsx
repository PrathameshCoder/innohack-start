"use client";

import { useState } from "react";
import { MessagesSquareIcon, SearchIcon } from "lucide-react";
import { ScrollRow } from "@/components/scroll-row";
import { AddPostButton } from "@/components/add-post";
import { PostCard } from "@/components/cards";
import { EmptyState, Loading, PageHeading } from "@/components/states";
import { Input } from "@/components/ui/input";
import { VoiceRooms } from "@/components/voice-rooms";
import { currentPerson, visiblePosts } from "@/lib/core/actions";
import { KIND_LABELS, can } from "@/lib/core/permissions";
import type { PostKind } from "@/lib/core/types";
import { useAppData } from "@/lib/data/use-app";

export function CommunityView() {
  const snapshot = useAppData();
  const [kind, setKind] = useState<PostKind | "all">("all");
  const [query, setQuery] = useState("");
  if (!snapshot) return <Loading />;
  const { data } = snapshot;
  const { role, name } = currentPerson(data);
  const visible = visiblePosts(data);
  const posts = visible.filter(
    (post) =>
      (kind === "all" || kind === post.kind) &&
      `${post.title} ${post.body}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const kinds = (["announcement", "question", "post"] as const).filter(
    (item) => item !== "post" || role !== "participant",
  );

  return (
    <div className="reveal space-y-9">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="eyebrow mb-3 text-primary">Good conversations make good connections</p>
          <PageHeading title="Hey, community.">
            Ask the question. Share the idea. Find your next collaborator.
          </PageHeading>
        </div>
        <AddPostButton role={role} />
      </div>
      {can(role, "voice.join") ? <VoiceRooms name={name} /> : null}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <ScrollRow label="Kinds of post">
          <button
            className="filter-pill"
            data-active={kind === "all"}
            aria-pressed={kind === "all"}
            onClick={() => setKind("all")}
          >
            <MessagesSquareIcon className="size-4" />
            Everything
          </button>
          {kinds.map((item) => (
            <button
              key={item}
              className="filter-pill"
              data-active={kind === item}
              aria-pressed={kind === item}
              onClick={() => setKind(item)}
            >
              {KIND_LABELS[item]}s
            </button>
          ))}
        </ScrollRow>
        <div className="relative lg:w-72">
          <label htmlFor="community-search" className="sr-only">
            Search conversations
          </label>
          <SearchIcon className="pointer-events-none absolute top-3 left-3.5 size-4 text-muted-foreground" />
          <Input
            id="community-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find a conversation…"
            className="h-10 rounded-full bg-card pl-10"
          />
        </div>
      </div>
      <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
        {posts.length} {posts.length === 1 ? "conversation" : "conversations"} in the mix
      </p>
      {posts.length ? (
        <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} data={data} />
          ))}
        </div>
      ) : (
        <EmptyState title={visible.length ? "No conversations match just yet" : "Every community starts with a hello"}>
          {visible.length ? "Try a different search or category." : "Press Add post to start the first conversation."}
        </EmptyState>
      )}
    </div>
  );
}
