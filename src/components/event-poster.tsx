import { AsteriskIcon, CoffeeIcon, LightbulbIcon, MicIcon, SparklesIcon } from "lucide-react";
import type { EventItem } from "@/lib/core/types";
import { formatDate } from "@/lib/core/dates";
import { eventPresentation, posterSeed } from "@/lib/event-presentation";
import { cn } from "@/lib/utils";

const ICONS = { connect: CoffeeIcon, build: LightbulbIcon, pitch: MicIcon, members: SparklesIcon };

// Each event gets one of these, so neighbouring events look different.
const COLOURS = ["bg-[#dbd6f7]", "bg-[#d5f566]", "bg-[#f4bfd5]", "bg-[#c9dce6]", "bg-[#ffd8a8]", "bg-[#bfe8d4]"];

export function EventPoster({ event, className }: { event: EventItem; className?: string }) {
  const presentation = eventPresentation(event);
  const Icon = ICONS[presentation.style];
  const background = COLOURS[posterSeed(event.id) % COLOURS.length];
  return (
    <div
      aria-hidden="true"
      className={cn(
        "poster poster-grain @container flex aspect-[1.6] flex-col justify-between p-5",
        background,
        className,
      )}
    >
      <div className="relative z-10 flex justify-between text-[11px] font-bold tracking-[0.12em] uppercase">
        <span>START NUREMBERG</span>
        <AsteriskIcon className="size-5" strokeWidth={2.5} />
      </div>
      <span className="relative z-10 max-w-[85%] text-[clamp(1.35rem,9cqw,2.25rem)] leading-[0.96] font-black tracking-[-0.065em] whitespace-pre-line">
        {presentation.headline}
      </span>
      <span className="relative z-10 text-[11px] font-bold">
        {formatDate(event.date)} · {event.startTime}
      </span>
      <div className="absolute -right-3 bottom-3 rotate-[-18deg] rounded-[30%] border-2 border-[#22231f]/70 p-5">
        <Icon className="size-12 sm:size-14" strokeWidth={1.4} />
      </div>
      <div className="absolute -right-9 -bottom-20 size-56 rounded-full border border-[#22231f]/15" />
    </div>
  );
}

export function CommunityArtwork() {
  return (
    <div
      aria-hidden="true"
      className="hero-art poster poster-grain relative flex min-h-80 flex-col justify-between rounded-[1.75rem] p-7 sm:min-h-96 sm:p-9"
    >
      <div className="relative z-10 flex items-start justify-between">
        <span className="text-xs font-bold tracking-[0.16em]">OFFLINE IS THE NEW ONLINE.</span>
        <AsteriskIcon className="size-8" strokeWidth={2.5} />
      </div>
      <div className="relative my-5 flex items-center">
        <p className="relative z-10 text-[4.5rem] leading-[0.84] font-black tracking-[-0.075em] sm:text-[5.75rem]">
          GO WHERE
          <br />
          YOU GROW<span className="text-[#6654d9]">.</span>
        </p>
      </div>
      <div className="relative z-10 flex items-end justify-between gap-4">
        <span className="text-xs font-semibold">
          A community for the curious.
          <br />
          Made in Nuremberg.
        </span>
        <div className="flex size-20 rotate-[-12deg] items-center justify-center rounded-full bg-[#f4bfd5] text-center text-xs leading-tight font-bold ring-1 ring-[#20221f]/10 sm:size-24">
          good people.
          <br />
          great ideas.
        </div>
      </div>
      <div className="star-shape absolute -right-6 bottom-20 size-32 rotate-12 bg-[#6654d9]" />
    </div>
  );
}
