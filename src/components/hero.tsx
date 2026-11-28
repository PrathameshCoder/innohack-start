"use client";

// The top of the home page: headline, countdown to the next event and a ticker.
// Everything shown comes from the app's own data.
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRightIcon } from "lucide-react";
import { Eyebrow } from "@/components/states";
import { Card, CardContent } from "@/components/ui/card";
import { berlinToUtc } from "@/lib/calendar/calendar";
import { formatDate } from "@/lib/core/dates";
import type { EventItem } from "@/lib/core/types";

const WORDS = ["events", "pitches", "people", "ideas"];

// One word after another, unless the person asked their device for less motion.
function RotatingWord() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % WORDS.length), 2400);
    return () => clearInterval(timer);
  }, []);
  return (
    <span key={index} className="rise inline-block text-brand-cyan">
      {WORDS[index]}
    </span>
  );
}

export function Hero({ name, role }: { name: string; role: string }) {
  return (
    <div className="stagger space-y-3">
      <Eyebrow>
        {role} · Hello, {name}
      </Eyebrow>
      <h1 className="underscore text-5xl leading-[1.02] font-extrabold tracking-tight uppercase sm:text-6xl">
        Start Hub
      </h1>
      <p className="text-xl font-semibold text-muted-foreground">
        One place for your <RotatingWord />
      </p>
    </div>
  );
}

function parts(milliseconds: number): [string, number][] {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  return [
    ["Days", Math.floor(seconds / 86_400)],
    ["Hrs", Math.floor(seconds / 3600) % 24],
    ["Min", Math.floor(seconds / 60) % 60],
    ["Sec", seconds % 60],
  ];
}

export function Countdown({ event }: { event: EventItem }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = berlinToUtc(event.date, event.startTime).getTime() - now;

  return (
    <Card className="ring-brand-mint/40">
      <CardContent className="space-y-3">
        <p className="text-xs font-semibold tracking-widest text-brand-mint uppercase">Next up</p>
        <h2 className="underscore text-2xl font-bold text-brand-mint">{event.title}</h2>
        <p className="text-sm text-muted-foreground">
          {formatDate(event.date)}, {event.startTime} · {event.place}
        </p>
        {left > 0 ? (
          <dl className="grid grid-cols-4 gap-2" aria-label="Time until the event starts">
            {parts(left).map(([label, value]) => (
              <div key={label} className="rounded-2xl border bg-muted p-2 text-center">
                <dd className="text-2xl font-bold text-brand-mint tabular-nums">{String(value).padStart(2, "0")}</dd>
                <dt className="text-[0.65rem] font-semibold tracking-wider text-muted-foreground uppercase">{label}</dt>
              </div>
            ))}
          </dl>
        ) : (
          <p className="font-semibold">It has started.</p>
        )}
        <Link
          href="/events"
          className="flex items-center justify-center gap-2 rounded-full border bg-muted py-3 font-bold transition hover:border-brand-mint"
        >
          See the event
          <ArrowUpRightIcon className="size-4" aria-hidden />
        </Link>
      </CardContent>
    </Card>
  );
}

// A line that scrolls by. The second copy only makes the loop seamless.
export function Ticker({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  const row = (hidden: boolean) => (
    <ul className="flex shrink-0 gap-3 pr-3" aria-hidden={hidden || undefined}>
      {[...items, ...items].map((item, i) => (
        <li
          key={i}
          aria-hidden={i >= items.length || undefined}
          className="flex items-center gap-2 rounded-full border bg-muted px-4 py-2 text-sm font-medium whitespace-nowrap"
        >
          <span className="glow-dot" aria-hidden />
          {item}
        </li>
      ))}
    </ul>
  );
  return (
    <div className="marquee">
      <div className="marquee-track">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
