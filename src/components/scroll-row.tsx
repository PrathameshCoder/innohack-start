"use client";

// A sideways row that is moved with arrow buttons instead of a scroll bar. The arrows
// appear only when the row does not fit. Swiping, trackpads and the keyboard still work.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const ARROW =
  "inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border bg-card text-primary transition-colors hover:border-primary hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:border-border disabled:bg-card disabled:opacity-35 md:size-10";

export function ScrollRow({ children, label, className }: { children: ReactNode; label?: string; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  // Runs after every render, so a changed list is measured again.
  useEffect(() => {
    const outer = box.current;
    const inner = row.current;
    if (!outer || !inner) return;
    const measure = () => {
      // Compared with the whole width, so showing the arrows cannot hide them again.
      setOverflows(inner.scrollWidth > outer.clientWidth + 1);
      setAtStart(inner.scrollLeft <= 1);
      setAtEnd(inner.scrollLeft + inner.clientWidth >= inner.scrollWidth - 1);
    };
    const sizes = new ResizeObserver(measure);
    for (const element of [outer, inner, ...inner.children]) sizes.observe(element);
    inner.addEventListener("scroll", measure, { passive: true });
    return () => {
      sizes.disconnect();
      inner.removeEventListener("scroll", measure);
    };
  });

  // When the arrows first appear, bring the chosen item into view.
  useEffect(() => {
    const inner = row.current;
    const chosen = inner?.querySelector('[aria-current="page"], [aria-pressed="true"]');
    if (!overflows || !inner || !chosen) return;
    const frame = inner.getBoundingClientRect();
    const item = chosen.getBoundingClientRect();
    if (item.right > frame.right) inner.scrollLeft += item.right - frame.right + 4;
  }, [overflows]);

  function move(direction: 1 | -1) {
    const inner = row.current;
    if (!inner) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    inner.scrollBy({ left: direction * inner.clientWidth * 0.75, behavior: still ? "auto" : "smooth" });
  }

  return (
    <div ref={box} className="flex max-w-full min-w-0 items-center gap-1.5">
      {overflows ? (
        <button type="button" className={ARROW} aria-label="Scroll left" disabled={atStart} onClick={() => move(-1)}>
          <ChevronLeftIcon className="size-4" aria-hidden="true" />
        </button>
      ) : null}
      <div
        ref={row}
        role={label ? "group" : undefined}
        aria-label={label}
        className={cn("scroll-row flex min-w-0 grow gap-2 overflow-x-auto p-1", className)}
      >
        {children}
      </div>
      {overflows ? (
        <button type="button" className={ARROW} aria-label="Scroll right" disabled={atEnd} onClick={() => move(1)}>
          <ChevronRightIcon className="size-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
