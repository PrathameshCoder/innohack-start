"use client";

import { PostCard } from "@/components/cards";
import { EmptyState, Loading, PageHeading } from "@/components/states";
import { currentPerson, visiblePosts } from "@/lib/core/actions";
import { useAppData } from "@/lib/data/use-app-data";

export function CommunityView() {
  const snapshot = useAppData();
  if (!snapshot) return <Loading />;
  const { data } = snapshot;
  const { role } = currentPerson(data);
  const posts = visiblePosts(data);

  return (
    <div className="space-y-3">
      <PageHeading title="Community">
        {role === "participant"
          ? "You see questions and their replies."
          : "You see posts, questions and their replies."}
      </PageHeading>
      {posts.length === 0 ? (
        <EmptyState title="Nothing here yet">No posts or questions to show.</EmptyState>
      ) : (
        posts.map((post) => <PostCard key={post.id} post={post} data={data} />)
      )}
    </div>
  );
}
