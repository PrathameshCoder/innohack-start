// One discovered event. Text from providers is shown as plain text only.
import { ArrowUpRightIcon, CalendarDaysIcon, MapPinIcon, UserRoundIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Found } from "@/lib/discovery/application/discover";
import { SOURCES } from "@/lib/discovery/domain/event";
import { cleanUrl } from "@/lib/discovery/domain/rules";
import { FORMAT_LABELS, formatPlace, formatPrice, formatWhen } from "@/lib/discovery/presentation/format";
import { cn } from "@/lib/utils";

export function FoundCard({ found, layout }: { found: Found; layout: "grid" | "list" }) {
  const { event, distance } = found;
  const register = cleanUrl(event.registrationUrl) ?? cleanUrl(event.eventUrl);
  // A city-centre position says little about a short distance, so none is claimed.
  const away =
    distance === null
      ? null
      : event.approximateLocation
        ? distance < 1
          ? "City centre, approx."
          : `About ${Math.round(distance)} km`
        : distance < 1
          ? "Under 1 km"
          : `${Math.round(distance)} km`;
  // One link per provider, even if it lists the event twice.
  const listings = event.listings.filter((l, i) => event.listings.findIndex((o) => o.source === l.source) === i);

  return (
    <article
      className={cn(
        "flex min-w-0 flex-col gap-4 rounded-2xl border bg-card p-5",
        layout === "list" && "lg:flex-row lg:items-start lg:gap-8",
      )}
    >
      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          <Badge>{event.categories[0]}</Badge>
          <Badge variant="outline">{formatPrice(event)}</Badge>
          {event.format ? <Badge variant="outline">{FORMAT_LABELS[event.format]}</Badge> : null}
        </div>
        <h2 className="text-lg leading-snug font-bold tracking-tight break-words">{event.title}</h2>
        <ul className="space-y-1.5 text-sm text-muted-foreground">
          <li className="flex gap-2">
            <CalendarDaysIcon className="mt-0.5 size-4 shrink-0" aria-label="When" />
            <span>{formatWhen(event)}</span>
          </li>
          <li className="flex gap-2">
            <MapPinIcon className="mt-0.5 size-4 shrink-0" aria-label="Where" />
            <span className="line-clamp-2 min-w-0 break-words">
              {away ? <strong className="font-semibold text-foreground">{away} · </strong> : null}
              {formatPlace(event)}
            </span>
          </li>
          {event.organizer ? (
            <li className="flex gap-2">
              <UserRoundIcon className="mt-0.5 size-4 shrink-0" aria-label="Organiser" />
              <span className="line-clamp-1 min-w-0 break-words">{event.organizer}</span>
            </li>
          ) : null}
        </ul>
        {event.description ? (
          <p className="line-clamp-3 text-sm leading-relaxed break-words">{event.description}</p>
        ) : null}
        {event.prize ? <p className="text-sm font-medium">Prizes: {event.prize}</p> : null}
        {event.registrationDeadline ? (
          <p className="text-sm font-medium">
            Register by {formatWhen({ start: event.registrationDeadline, end: null, timezone: event.timezone })}
          </p>
        ) : null}
      </div>
      <div className={cn("mt-auto space-y-3", layout === "list" && "lg:mt-0 lg:w-56 lg:shrink-0")}>
        {register ? (
          <Button asChild className="h-11 w-full rounded-full">
            <a href={register} target="_blank" rel="noopener noreferrer">
              Register
              <ArrowUpRightIcon />
              <span className="sr-only"> for {event.title} (opens another site)</span>
            </a>
          </Button>
        ) : null}
        <p className="text-xs text-muted-foreground">
          Listed on{" "}
          {listings.map((listing, index) => (
            <span key={listing.source}>
              {index > 0 ? " and " : ""}
              <a
                href={cleanUrl(listing.eventUrl) ?? SOURCES[listing.source].home}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-foreground underline underline-offset-2"
              >
                {SOURCES[listing.source].name}
              </a>
            </span>
          ))}
        </p>
      </div>
    </article>
  );
}
