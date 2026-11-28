"use client";

import { BookmarkIcon, CalendarDaysIcon, MapPinIcon, MessageCircleIcon } from "lucide-react";
import { EventDetails } from "@/components/event-details";
import { EventPoster } from "@/components/event-poster";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { personName } from "@/lib/core/actions";
import { formatDate, formatStamp, formatTimeRange } from "@/lib/core/dates";
import { KIND_LABELS } from "@/lib/core/permissions";
import type { AppData, EventItem, Post } from "@/lib/core/types";
import { isSafeImage } from "@/lib/core/validation";
import { eventPresentation, initials } from "@/lib/event-presentation";
import { cn } from "@/lib/utils";

export function EventCard({
  event,
  data,
  saved,
  onToggleSaved,
  layout = "grid",
}: {
  event: EventItem;
  data: AppData;
  saved: boolean;
  onToggleSaved: () => void;
  layout?: "grid" | "list";
}) {
  const list = layout === "list";
  return (
    <Dialog>
      <Card className="group relative gap-0 overflow-hidden rounded-2xl py-0 shadow-none ring-border transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-black/5">
        <DialogTrigger asChild>
          <button
            aria-label={`View ${event.title}`}
            className={cn(
              "w-full text-left outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring",
              list && "sm:grid sm:grid-cols-[13rem_1fr]",
            )}
          >
            <EventPoster event={event} className={cn(list && "hidden aspect-auto h-full min-h-48 w-full sm:flex")} />
            <div className={cn("space-y-3 p-5", list && "pr-14 sm:p-6 sm:pr-16")}>
              <div className="flex items-center gap-2 text-xs font-medium text-primary">
                <span>{eventPresentation(event).category}</span>
                <span aria-hidden="true">/</span>
                <span className="text-muted-foreground">
                  {event.visibility === "public" ? "Open to everyone" : "Members only"}
                </span>
              </div>
              <h3 className="text-xl leading-tight font-bold tracking-[-0.035em] transition-colors group-hover:text-primary">
                {event.title}
              </h3>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p className="flex items-start gap-2">
                  <CalendarDaysIcon className="mt-0.5 size-4 shrink-0" />
                  <span>
                    {formatDate(event.date)}
                    <span className="block pt-0.5 text-xs">
                      {formatTimeRange(event.startTime, event.endTime)} · Nuremberg time
                    </span>
                  </span>
                </p>
                <p className="flex items-start gap-2">
                  <MapPinIcon className="mt-0.5 size-4 shrink-0" />
                  <span className="line-clamp-1">{event.place}</span>
                </p>
              </div>
              {list ? (
                <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{event.description}</p>
              ) : null}
              <div className="flex items-center justify-between border-t pt-3 text-sm">
                <span className="text-muted-foreground">
                  {event.rsvps.length
                    ? `${event.rsvps.length} ${event.rsvps.length === 1 ? "person" : "people"} going`
                    : "Be part of it"}
                </span>
                <span className="font-semibold text-foreground">View event</span>
              </div>
            </div>
          </button>
        </DialogTrigger>
        <Button
          variant="secondary"
          size="icon"
          className={cn(
            "absolute top-3 right-3 size-9 rounded-full bg-white/85 text-[#20221f] shadow-sm backdrop-blur-sm hover:bg-white",
            list && "sm:top-5 sm:right-5",
          )}
          aria-label={`${saved ? "Unsave" : "Save"} ${event.title}`}
          aria-pressed={saved}
          onClick={onToggleSaved}
        >
          <BookmarkIcon className="size-4" fill={saved ? "currentColor" : "none"} />
        </Button>
      </Card>
      <EventDetails event={event} data={data} saved={saved} onToggleSaved={onToggleSaved} />
    </Dialog>
  );
}

export function PostCard({ post, data }: { post: Post; data: AppData }) {
  const author = personName(data, post.authorId);
  return (
    <Card className="gap-5 rounded-2xl py-6 shadow-none ring-border">
      <CardHeader className="px-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="avatar">{initials(author)}</span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{author}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{formatStamp(post.createdAt)}</p>
            </div>
          </div>
          <Badge
            variant="secondary"
            className={cn(
              "shrink-0 rounded-full px-3 py-1 text-xs font-medium",
              post.kind === "announcement" && "bg-[#d5f566] text-[#354020]",
              post.kind === "question" && "bg-[#e5defa] text-[#4f427e]",
            )}
          >
            {KIND_LABELS[post.kind]}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 px-6">
        <h3 className="text-xl leading-snug font-bold tracking-[-0.035em]">{post.title}</h3>
        <p className="text-base leading-relaxed break-words whitespace-pre-line text-muted-foreground">{post.body}</p>
        {isSafeImage(post.image) ? (
          // Embedded images are validated by the shared core rules.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.image}
            alt={`Picture added to “${post.title}”`}
            className="max-h-96 w-full rounded-xl border bg-muted object-contain"
          />
        ) : null}
        <div className="flex items-center gap-2 border-t pt-4 text-sm text-muted-foreground">
          <MessageCircleIcon className="size-4" />
          {post.replies.length === 1 ? "1 reply" : `${post.replies.length} replies`}
        </div>
        {post.replies.length > 0 ? (
          <ul className="space-y-4 rounded-xl bg-muted/60 p-4">
            {post.replies.map((reply) => (
              <li key={reply.id} className="flex gap-3">
                <span className="avatar size-7 text-xs ring-0">{initials(personName(data, reply.authorId))}</span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    {personName(data, reply.authorId)}
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      {formatStamp(reply.createdAt)}
                    </span>
                  </p>
                  <p className="mt-1 text-sm leading-relaxed break-words whitespace-pre-line text-muted-foreground">
                    {reply.body}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </CardContent>
    </Card>
  );
}
