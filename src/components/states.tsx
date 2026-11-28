// Shared headings and loading, empty and no-access states.
import type { ReactNode } from "react";

// A small coloured label with a line, as on START's site.
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-sm font-medium text-brand-cyan">
      <span aria-hidden className="h-0.5 w-8 shrink-0 rounded-full bg-current" />
      {children}
    </p>
  );
}

export function PageHeading({ title, eyebrow, children }: { title: string; eyebrow?: string; children?: ReactNode }) {
  return (
    <div className="mb-5 min-w-0">
      {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
      <h1 className="underscore text-3xl font-bold tracking-tight break-words sm:text-4xl">{title}</h1>
      {children ? <p className="mt-2 text-sm text-muted-foreground">{children}</p> : null}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed p-6 text-center">
      <p className="font-semibold">{title}</p>
      {children ? <div className="mt-1 text-sm text-muted-foreground">{children}</div> : null}
    </div>
  );
}

export function Loading() {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">Loading the demo data</span>
      <div className="h-10 w-48 animate-pulse rounded-full bg-muted" />
      <div className="h-28 animate-pulse rounded-3xl bg-muted" />
      <div className="h-28 animate-pulse rounded-3xl bg-muted" />
    </div>
  );
}
