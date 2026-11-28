"use client";

import Link from "next/link";
import {
  AsteriskIcon,
  CalendarDaysIcon,
  HandshakeIcon,
  MapPinIcon,
  PresentationIcon,
  SparklesIcon,
} from "lucide-react";
import { PostCard } from "@/components/cards";
import { EventExplorer } from "@/components/event-explorer";
import { CommunityArtwork } from "@/components/event-poster";
import { Countdown, Ticker } from "@/components/hero";
import { EmptyState, Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { currentPerson, visibleEvents, visiblePosts } from "@/lib/core/actions";
import { berlinToday, formatDate } from "@/lib/core/dates";
import { visibleEntries, visiblePitches } from "@/lib/core/features";
import { backend, useAppData } from "@/lib/data/use-app";
import { initials } from "@/lib/event-presentation";

export function HomeView() {
  const snapshot = useAppData();
  if (!snapshot) return <Loading />;
  const { data } = snapshot;
  const viewer = currentPerson(data);
  const events = visibleEvents(data);
  const latest = visiblePosts(data).slice(0, 3);
  const upcoming = events.filter((event) => event.date >= berlinToday());
  const next = upcoming[0];

  return (
    <div className="space-y-14 sm:space-y-20">
      <section
        className="reveal grid items-center gap-9 pb-1 lg:grid-cols-[1.15fr_1fr] lg:gap-14"
        aria-labelledby="discover-title"
      >
        <div className="py-2">
          <p className="eyebrow mb-6 inline-flex items-center gap-2 text-muted-foreground">
            <span className="flex size-6 items-center justify-center rounded-full bg-[#d5f566] text-[#34401c]">
              <MapPinIcon className="size-3.5" />
            </span>
            Nuremberg, meet your people
          </p>
          <h1 id="discover-title" className="display-title">
            Less scrolling.
            <br />
            More{" "}
            <span className="relative inline-block text-primary">
              showing up.
              <svg
                aria-hidden="true"
                viewBox="0 0 430 20"
                className="absolute -bottom-3 left-0 w-full overflow-visible text-[#b8d949]"
                fill="none"
              >
                <path d="M5 13C100 0 280 0 425 9" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
              </svg>
            </span>
          </h1>
          <p className="mt-8 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
            Big ideas. New faces. Your kind of energy.
            <br className="hidden sm:block" /> Find the events and people that move you forward.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button asChild className="h-12 gap-2 rounded-full px-6 text-sm">
              <a href="#discover-events">
                <CalendarDaysIcon className="size-4" />
                Explore events
              </a>
            </Button>
            <Button asChild variant="ghost" className="h-12 rounded-full px-5">
              <Link href="/community">Find your people</Link>
            </Button>
          </div>
          <div className="mt-8 flex items-center gap-3">
            <div className="flex -space-x-2" aria-hidden="true">
              {data.people.slice(0, 4).map((person, index) => (
                <span
                  key={person.id}
                  className="avatar size-8 text-[10px]"
                  style={{ backgroundColor: ["#dcd6ff", "#f4bfd5", "#d5f566", "#c9dce6"][index], color: "#34352f" }}
                >
                  {initials(person.name)}
                </span>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">A little curiosity. A whole lot of community.</p>
          </div>
        </div>
        <CommunityArtwork />
      </section>

      {backend.mode === "demo" ? (
        <section aria-label="Community spaces" className="grid gap-5 lg:grid-cols-3">
          <div className="grid gap-5 sm:grid-cols-2 lg:col-span-2">
            {[
              {
                href: "/pitches",
                title: "Ideas deserve a stage.",
                label: "Pitch room",
                note: `${visiblePitches(data).length} pitches to explore`,
                icon: PresentationIcon,
              },
              {
                href: "/board",
                title: "Good things take a team.",
                label: "Ask and offer",
                note: `${visibleEntries(data).filter((entry) => entry.open).length} open asks and offers`,
                icon: HandshakeIcon,
              },
            ].map(({ href, title, label, note, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="group flex flex-col justify-between gap-5 rounded-2xl border bg-card p-6 transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Icon className="size-8 text-primary" strokeWidth={1.5} />
                <div>
                  <p className="eyebrow text-primary">{label}</p>
                  <h2 className="mt-3 text-2xl font-bold tracking-tight">{title}</h2>
                  <p className="mt-3 text-sm text-muted-foreground">{note}</p>
                </div>
              </Link>
            ))}
          </div>
          {next ? <Countdown event={next} /> : null}
        </section>
      ) : next ? (
        <Countdown event={next} />
      ) : null}

      <section
        id="discover-events"
        className="reveal space-y-7"
        aria-labelledby="events-title"
        style={{ animationDelay: "80ms" }}
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow mb-2 text-primary">Make some plans</p>
            <h2 id="events-title" className="section-title">
              Your next “I was there.”
            </h2>
          </div>
          <span className="hidden items-center gap-2 text-sm text-muted-foreground sm:flex">
            <SparklesIcon className="size-4" />
            Good things happen IRL.
          </span>
        </div>
        <EventExplorer events={events} data={data} />
        <Ticker items={upcoming.slice(0, 4).map((event) => `${event.title} · ${formatDate(event.date)}`)} />
      </section>

      <section className="space-y-6" aria-labelledby="community-title">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow mb-2 text-primary">Between the meetups</p>
            <h2 id="community-title" className="section-title">
              The conversation starts here.
            </h2>
          </div>
          <Button asChild variant="outline" className="h-10 rounded-full px-5">
            <Link href="/community">All conversations</Link>
          </Button>
        </div>
        {latest.length ? (
          <div className="grid items-start gap-5 lg:grid-cols-3">
            {latest.map((post) => (
              <PostCard key={post.id} post={post} data={data} />
            ))}
          </div>
        ) : (
          <EmptyState title="Be the first to say hello">Start a conversation in the community.</EmptyState>
        )}
      </section>
      <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <AsteriskIcon className="size-4 text-primary" />
        Built for curious minds. Including yours, {viewer.name.split(" ")[0]}.
      </p>
    </div>
  );
}
