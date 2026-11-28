// The app's own mark: not START's logo.
import { cn } from "@/lib/utils";

export function Mark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-[#8b84d7] to-[#05c3de] text-xs font-extrabold text-[#0a0918]",
        className,
      )}
    >
      SH
    </span>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("truncate text-lg font-extrabold tracking-tight uppercase", className)}>
      Start <span className="font-medium text-brand-cyan">Hub</span>
    </span>
  );
}
