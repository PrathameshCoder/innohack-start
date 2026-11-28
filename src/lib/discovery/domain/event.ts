// Domain: what a discovered event is. Plain types; no network, no screens.
// Anything a provider does not tell us stays null. Nothing is made up.

export const CATEGORIES = [
  "Hackathons",
  "Startup events",
  "AI and machine learning",
  "Technology meetups",
  "Founder networking",
  "Pitch competitions",
  "Demo days",
  "Conferences",
  "Workshops",
  "Innovation challenges",
  "Entrepreneurship",
  "Investor networking",
  "Other events",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const SOURCES = {
  foundercal: {
    name: "FounderCal",
    home: "https://foundercal.com",
    credit: "Event data from FounderCal.",
  },
  hackalendar: {
    name: "Hackalendar",
    home: "https://hackalendar.com",
    credit: "Event data from Hackalendar. Venue addresses from OpenStreetMap contributors, ODbL.",
  },
  hacktrack: {
    name: "HackTrack EU",
    home: "https://hacktrack-eu.vercel.app",
    credit: "Event data from HackTrack EU.",
  },
} as const;
export type SourceId = keyof typeof SOURCES;
export const SOURCE_IDS = Object.keys(SOURCES) as SourceId[];

export type Format = "in_person" | "online" | "hybrid";

export interface Listing {
  source: SourceId;
  eventUrl: string; // the page at the provider
  registrationUrl: string | null; // the organiser's sign-up page
}

export interface DiscoveredEvent {
  id: string;
  title: string;
  description: string | null;
  categories: Category[]; // the first one is the main one
  start: string; // an ISO moment, or YYYY-MM-DD when no hour was published
  end: string | null;
  timezone: string | null; // IANA name, when published
  registrationDeadline: string | null;
  organizer: string | null;
  venue: string | null;
  city: string | null;
  country: string | null; // two-letter code
  latitude: number | null;
  longitude: number | null;
  approximateLocation: boolean; // true when the point is only the city centre
  format: Format | null;
  isFree: boolean | null;
  priceMin: number | null;
  priceMax: number | null;
  currency: string | null;
  prize: string | null;
  image: string | null;
  registrationUrl: string | null;
  eventUrl: string;
  source: SourceId; // where the details above mainly come from
  listings: Listing[]; // every provider that lists it
  firstSeenAt: string;
  syncedAt: string;
}

// What an adapter hands over: everything but what the synchronisation adds.
export type ProviderEvent = Omit<DiscoveredEvent, "id" | "listings" | "firstSeenAt" | "syncedAt" | "source"> & {
  sourceKey: string; // stable within one provider
};

export type SyncState = "ok" | "partial" | "failed";

export interface SourceStatus {
  source: SourceId;
  state: SyncState;
  fetched: number; // events received in this run
  published: number; // events in the feed, including saved ones
  skipped: number; // records that could not be used
  lastSuccessAt: string | null;
  note: string | null;
}

export interface Feed {
  generatedAt: string;
  sources: SourceStatus[];
  events: DiscoveredEvent[];
}
