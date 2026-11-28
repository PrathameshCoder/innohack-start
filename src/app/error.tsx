"use client";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/states";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <EmptyState title="Something went wrong">
      <p>This screen could not be shown. If it happens again, press Reset demo at the top.</p>
      <Button className="mt-3 h-10" onClick={reset}>
        Try again
      </Button>
    </EmptyState>
  );
}
