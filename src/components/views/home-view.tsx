"use client";

import Link from "next/link";
import { CalendarDaysIcon, HandshakeIcon, MessagesSquareIcon, PresentationIcon } from "lucide-react";
import { PostCard } from "@/components/cards";
import { EventCard } from "@/components/events/event-card";
import { Countdown, Hero, Ticker } from "@/components/hero";
import { EmptyState, Loading } from "@/components/states";
import { Card, CardContent } from "@/components/ui/card";
import { currentPerson, visibleEvents, visiblePosts } from "@/lib/core/actions";
import { berlinToday, formatDate } from "@/lib/core/dates";
import { visibleEntries, visiblePitches } from "@/lib/core/features";
import { ROLE_LABELS } from "@/lib/core/permissions";
import { backend, useAppData } from "@/lib/data/use-app";

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function HomeView() {
  const snapshot = useAppData();
  if (!snapshot) return <Loading />;
  const { data } = snapshot;
  const viewer = currentPerson(data);
  const today = berlinToday();
  const allUpcoming = visibleEvents(data).filter((event) => event.date >= today);
  const upcoming = allUpcoming.slice(0, 3);
  const posts = visiblePosts(data);
  const latest = posts.slice(0, 2);
  const [next] = allUpcoming;

  const ticker = [
    ...allUpcoming.slice(0, 4).map((event) => `${event.title} · ${formatDate(event.date)}`),
    ...posts
      .filter((post) => post.kind === "announcement")
      .slice(0, 2)
      .map((post) => post.title),
  ];

  const tiles = [
    { href: "/events", icon: CalendarDaysIcon, title: "Events", note: `${allUpcoming.length} coming up` },
    {
      href: "/community",
      icon: MessagesSquareIcon,
      title: "Community",
      note: count(posts.length, "entry", "entries"),
    },
    ...(backend.mode === "demo"
      ? [
          {
            href: "/pitches",
            icon: PresentationIcon,
            title: "Pitch room",
            note: count(visiblePitches(data).length, "pitch", "pitches"),
          },
          {
            href: "/board",
            icon: HandshakeIcon,
            title: "Ask and offer",
            note: count(visibleEntries(data).filter((entry) => entry.open).length, "open entry", "open entries"),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-8">
      <Hero name={viewer.name} role={ROLE_LABELS[viewer.role]} />
      <Ticker items={ticker} />
      {next ? <Countdown event={next} /> : null}

      <nav aria-label="Areas" className="stagger grid grid-cols-2 gap-3">
        {tiles.map(({ href, icon: Icon, title, note }) => (
          <Link key={href} href={href} className="rounded-3xl">
            <Card className="h-full">
              <CardContent className="space-y-2">
                <Icon className="size-6 text-brand-cyan" aria-hidden />
                <p className="font-bold">{title}</p>
                <p className="text-xs text-muted-foreground">{note}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </nav>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="underscore text-2xl font-bold">Next events</h2>
          <Link
            href="/events"
            className="py-2 text-sm font-semibold text-brand-cyan underline-offset-4 hover:underline"
          >
            All events
          </Link>
        </div>
        <div className="stagger space-y-3">
          {upcoming.length === 0 ? (
            <EmptyState title="No upcoming events">There is nothing on the calendar for you right now.</EmptyState>
          ) : (
            upcoming.map((event) => <EventCard key={event.id} event={event} data={data} />)
          )}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="underscore text-2xl font-bold">Community</h2>
          <Link
            href="/community"
            className="py-2 text-sm font-semibold text-brand-cyan underline-offset-4 hover:underline"
          >
            All of it
          </Link>
        </div>
        <div className="stagger space-y-3">
          {latest.length === 0 ? (
            <EmptyState title="Nothing here yet">No posts or questions to show.</EmptyState>
          ) : (
            latest.map((post) => <PostCard key={post.id} post={post} data={data} />)
          )}
        </div>
      </section>
    </div>
  );
}
