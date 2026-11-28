# Find events ("Discover Events")

Real upcoming hackathons, start-up events, meetups and conferences from three free
sources, with search, filters and distance. It is at `/discover/` in the app.

## How it works

The app is a static site on GitHub Pages. It has no server and no database of its own, so:

1. The pipeline (`.github/workflows/pipeline.yml`) runs every six hours, on every push to
   `main`, and by hand.
2. `tools/sync-events.mjs` asks the three providers, cleans and merges the answers, and
   writes plain JSON files next to the built pages (`out/data/events/`). Nothing fetched is
   committed to the repository.
3. The page loads that file and searches, filters and sorts it in the browser.

```
src/lib/discovery/
  domain/          event model, categories, expiry, duplicates, distance, text clean-up
  application/     the EventProvider interface, synchronisation, search
  infrastructure/  one adapter per provider, polite requests, city positions
  presentation/    wording of dates and prices, loading the feed
src/components/discover/, src/components/views/discover-view.tsx
tools/sync-events.mjs
```

Each part has one job and depends inwards, on interfaces where the outside world is
involved:

| Principle             | Where                                                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| One job per file      | One file per domain rule set, per source, per step of the sync, per part of the page                                            |
| Open to extension     | A new filter is one rule in `application/filters.ts`; a new order one entry in `sorting.ts`                                     |
| Interchangeable parts | Every source behaves the same behind `EventProvider`, also when it fails                                                        |
| Small interfaces      | `EventProvider` and `Geocoder` have one method each                                                                             |
| Depend on interfaces  | The sync and the city lookup do not know which services they talk to; `tools/sync-events.mjs` and `infrastructure/` choose them |

To add a source, write an object with `id` and `fetchEvents()` (see
`application/provider.ts`), add its name to `SOURCES` and list it in
`defaultProviders` in `infrastructure/providers.ts`.
To stop using one, remove it from that list.

## Running it

- On the live site there is nothing to do.
- `npm run dev` reads the live site's feed. Set `NEXT_PUBLIC_EVENT_FEED_URL` to read another.
- To make a feed yourself: `npm run build`, then `npm run sync:events`. It takes about two
  minutes, because requests are deliberately spaced out.
- To refresh the live site by hand: GitHub > Actions > Pipeline > Run workflow, and tick
  "Ask the event providers again". Only people with write access to the repository can.

A feed younger than five hours is published again without asking the providers, so that
several pushes in a row do not send them hundreds of requests.

GitHub may start a scheduled run late, and switches schedules off in a repository with no
activity for 60 days.

## Read-only data addresses

These are files, not a query API. All filtering happens in the browser.

| Asked for                    | Address under `/innohack-start/` |
| ---------------------------- | -------------------------------- |
| `GET /api/events`            | `data/events/events.json`        |
| `GET /api/events/{id}`       | `data/events/event/{id}.json`    |
| `GET /api/events/categories` | `data/events/categories.json`    |
| `GET /api/events/locations`  | `data/events/locations.json`     |
| `GET /api/events/sources`    | `data/events/sources.json`       |
| `GET /api/events/stats`      | `data/events/stats.json`         |

## What this version does not have

- No server endpoints: the addresses above ignore query parameters. Search, geographic
  filters, pagination and sorting are in `application/discover.ts` and run in the browser.
- No database, migrations or PostGIS. The published file is the store. If the events move
  into a database (for example Supabase with PostGIS), the domain and application code can
  stay; a repository for saving and a query endpoint would be new.
- No scheduler of our own: GitHub Actions is the scheduler.

## The sources

Checked on 28 November 2026. None needs a key or costs money.

| Source                                               | Asked                                                                                                   | Limits and pagination                        | Terms found                                                                                                            |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| [FounderCal](https://foundercal.com/docs)            | `/api/events.json?city=…&limit=200`, one city at a time, 1.1 s apart; split by type when a city is full | No number stated ("fair use"). No pagination | Cite FounderCal with a link when using the data                                                                        |
| [Hackalendar](https://hackalendar.com/api)           | `/api/events?limit=200&offset=…` until `hasMore` is false                                               | No read limit stated                         | Link to the organiser's registration page. Attribution appreciated. Venue addresses © OpenStreetMap contributors, ODbL |
| [HackTrack EU](https://hacktrack-eu.vercel.app/docs) | `/api/hackathons?status=upcoming`, once per run                                                         | 100 an hour, 10 a minute                     | FAQ: free for reasonable personal and small-scale commercial use                                                       |

**Not settled.** None of the three says whether a copy of its data may be republished or
cached, and only HackTrack mentions commercial use. HackTrack's README names the MIT
licence, but its licence file could not be opened. Every card links back to its source.
**Ask the three providers before using this beyond a prototype.**

## What the data looks like

On the first run: about 2,850 events, almost all from FounderCal, 12 from Hackalendar and
3 from HackTrack EU.

- Missing details stay missing and are shown as such. No provider sends images.
- Hackalendar and HackTrack send no coordinates, and many FounderCal events have none.
  The position is then the middle of other events in that city, or one lookup at
  [OpenStreetMap Nominatim](https://operations.osmfoundation.org/policies/nominatim/)
  (at most one a second, answers kept in `geocache.json`, at most 60 new cities a run).
  Such distances are shown as "About … km".
- FounderCal names a city area, so an event near a large city can carry that city's name.
- Categories come from the provider's event type and keywords in the title. No AI. Some
  will be wrong.
- Two listings are one event when they start the same day and their titles nearly match in
  the same city, or they share a sign-up page and similar titles. Some duplicates will
  remain; a repeated event on several days stays several events.
- Speakers and hosts are not copied. Organiser names are shown as the source gives them.

## When a source fails

Each source is handled on its own, with a 20 second time limit, three retries with growing
pauses, and waiting when asked to (`429`). If one fails, its last published events stay
until they are over, the page says so, and the run shows a warning. The deploy continues.

## Privacy

A visitor's location never leaves their browser. The sync sends providers nothing about
anyone; it names itself `start-hub-event-sync/1.0`.

## Checks

`node checks/all.mjs` includes `checks/discovery.mjs` (clean-up, categories, expiry,
duplicates, distance, filters) and `checks/discovery-sync.mjs` (each adapter, retries,
rate limits, a failing source, city lookups). Both use made-up events and no network, so a
provider that changes its format shows up in the pipeline's sync log, not in the checks.
