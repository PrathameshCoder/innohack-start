// How an event and a community post look in a list.
import { CalendarDaysIcon, MapPinIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { personName } from "@/lib/core/actions";
import { formatDate, formatStamp, formatTimeRange } from "@/lib/core/dates";
import { KIND_LABELS } from "@/lib/core/permissions";
import type { AppData, EventItem, Post, PostKind } from "@/lib/core/types";

const KIND_BADGE: Record<PostKind, "default" | "secondary" | "outline"> = {
  announcement: "default",
  question: "secondary",
  post: "outline",
};

export function EventCard({ event }: { event: EventItem }) {
  const going = event.rsvps.length;
  return (
    <Card size="sm">
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-medium break-words">{event.title}</h3>
          <Badge variant="outline" className="shrink-0">
            {event.visibility === "public" ? "Public" : "Members only"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-1 text-muted-foreground">
        <p className="flex items-center gap-2">
          <CalendarDaysIcon className="size-4 shrink-0" aria-hidden />
          {formatDate(event.date)}, {formatTimeRange(event.startTime, event.endTime)}
        </p>
        <p className="flex items-center gap-2">
          <MapPinIcon className="size-4 shrink-0" aria-hidden />
          <span className="break-words">{event.place}</span>
        </p>
        <p className="pt-1 text-foreground">{event.description}</p>
        <p>
          {going === 0 ? "No RSVPs yet" : going === 1 ? "1 person is going" : `${going} people are going`}
        </p>
      </CardContent>
    </Card>
  );
}

export function PostCard({ post, data }: { post: Post; data: AppData }) {
  return (
    <Card size="sm">
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-medium break-words">{post.title}</h3>
          <Badge variant={KIND_BADGE[post.kind]} className="shrink-0">
            {KIND_LABELS[post.kind]}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          {personName(data, post.authorId)}, {formatStamp(post.createdAt)}
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="break-words whitespace-pre-line">{post.body}</p>
        {post.replies.length === 0 ? (
          <p className="text-xs text-muted-foreground">No replies yet.</p>
        ) : (
          <ul className="space-y-2 border-l-2 pl-3">
            {post.replies.map((reply) => (
              <li key={reply.id}>
                <p className="text-xs text-muted-foreground">
                  {personName(data, reply.authorId)}, {formatStamp(reply.createdAt)}
                </p>
                <p className="break-words whitespace-pre-line">{reply.body}</p>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
