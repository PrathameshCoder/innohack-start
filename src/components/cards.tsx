// How a community entry looks in a list.
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { personName } from "@/lib/core/actions";
import { formatStamp } from "@/lib/core/dates";
import { KIND_LABELS } from "@/lib/core/permissions";
import type { AppData, Post, PostKind } from "@/lib/core/types";
import { isSafeImage } from "@/lib/core/validation";

const KIND_BADGE: Record<PostKind, "default" | "secondary" | "outline"> = {
  announcement: "default",
  question: "secondary",
  post: "outline",
};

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
        {isSafeImage(post.image) ? (
          // The picture is stored inside the entry, so there is nothing for Next.js to optimise.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.image}
            alt={`Picture added to “${post.title}”`}
            className="max-h-96 w-full rounded-lg border bg-muted object-contain"
          />
        ) : null}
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
