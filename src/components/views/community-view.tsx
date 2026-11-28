"use client";

import { AddPostButton } from "@/components/add-post";
import { PostCard } from "@/components/cards";
import { EmptyState, Loading, PageHeading } from "@/components/states";
import { currentPerson, visiblePosts } from "@/lib/core/actions";
import { useAppData } from "@/lib/data/use-app";

export function CommunityView() {
  const snapshot = useAppData();
  if (!snapshot) return <Loading />;
  const { data } = snapshot;
  const { role } = currentPerson(data);
  const posts = visiblePosts(data);

  return (
    <div className="stagger space-y-3">
      <div className="flex items-start justify-between gap-3">
        <PageHeading title="Community" eyebrow="Ask, share, announce">
          {role === "participant"
            ? "You see announcements, questions and their replies."
            : "You see announcements, posts, questions and their replies."}
        </PageHeading>
        <AddPostButton role={role} />
      </div>
      {posts.length === 0 ? (
        <EmptyState title="Nothing here yet">Press Add post to write the first entry.</EmptyState>
      ) : (
        posts.map((post) => <PostCard key={post.id} post={post} data={data} />)
      )}
    </div>
  );
}
