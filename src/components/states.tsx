// Shared loading, empty and no-access states.
import type { ReactNode } from "react";

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="eyebrow mb-3 text-primary">{children}</p>;
}

export function PageHeading({ title, eyebrow, children }: { title: string; eyebrow?: string; children?: ReactNode }) {
  return (
    <div>
      {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
      <h1 className="text-4xl font-bold tracking-[-0.055em] sm:text-6xl">{title}</h1>
      {children ? <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">{children}</p> : null}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
      <p className="text-xl font-bold tracking-tight">{title}</p>
      {children ? (
        <div className="mx-auto mt-3 max-w-md text-base leading-relaxed text-muted-foreground">{children}</div>
      ) : null}
    </div>
  );
}

export function Loading() {
  return (
    <div role="status" className="space-y-7 py-5">
      <span className="sr-only">Loading the demo data</span>
      <div className="h-10 w-48 animate-pulse rounded-xl bg-muted" />
      <div className="h-72 animate-pulse rounded-3xl bg-muted" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((id) => (
          <div key={id} className="h-72 animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
    </div>
  );
}
