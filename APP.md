# START Hub

A demo-only community hub prototype for START Nuremberg, built on the anti-slop starter
kit. To clone and run it, see [README.md](README.md). The kit's own notes are in
[KIT.md](KIT.md).

## Two modes

The mode is chosen when the app is built.

|                        | Local demo (default)                        | With Supabase                                              |
| ---------------------- | ------------------------------------------- | ---------------------------------------------------------- |
| Turned on by           | nothing                                     | two values in `.env.local`, see [SUPABASE.md](SUPABASE.md) |
| Login                  | three made-up accounts, one per role        | log in and create account                                  |
| Data                   | sample data in localStorage, **Reset demo** | shared Supabase database                                   |
| Who enforces the roles | the app only                                | the database rules                                         |

The first version of the brief ruled out a database and real login. We added both later
because the team asked for them. The local demo still works without them.

## Run it

Needs Node.js 22.18 or newer.

```
npm install
npm run dev
```

## Check it

```
node checks/all.mjs
npm run build
node checks/build-output.mjs
```

| Check             | What it proves                                                                                                                                                                    |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Self-test         | Each check below can still fail.                                                                                                                                                  |
| Messages          | The confirmation email carries the event's own title, date, time, place and link.                                                                                                 |
| Event helper      | Sample notes give the expected facts and flags, nothing is invented, and all three messages say exactly those facts. **Our samples, unconfirmed.**                                |
| Real cases        | The kit's four painting cases, still running until START cases replace them.                                                                                                      |
| Confirmed answers | No confirmed answer changed without a new confirmation.                                                                                                                           |
| Role permissions  | The app lets each role do exactly what the table says. **Our assumption, not confirmed by START.**                                                                                |
| Demo data         | Saving and reset work, damaged data is reported, sample data holds no personal details.                                                                                           |
| Calendar          | The `.ics` file and Google link are at the right Europe/Berlin time in winter, summer and on clock-change days, whatever time zone the device uses. **Our samples, unconfirmed.** |
| START features    | Handover and rerun, pitch room and ask-and-offer matching follow their rules. **Our ideas, unconfirmed.**                                                                         |
| Voice rooms       | Voice stays off without settings, unsafe token addresses are refused, and the local token server signs microphone-only, one-room, one-hour tokens. No call is made.               |
| Database rules    | `supabase/schema.sql`, run in a local Postgres, agrees with the app's rules and blocks the usual ways around them. It is not a test of your live Supabase project.                |
| Secret keys       | No secret database key is in the files that get published.                                                                                                                        |
| Event discovery   | Outside text is cleaned, finished events go, duplicates merge, and distance and filters give the expected events. **Made-up events.**                                             |
| Event sync        | The three source adapters, retries and rate limits, and that one failing source keeps its saved events. **No network.**                                                           |
| Slop scan         | No filler or unfinished markers in `site/`, `src/` or `public/`.                                                                                                                  |
| Built app         | Every page is built, says "Demo mode", uses the right base path, loads no scripts or styles from other servers and holds no secret key.                                           |

## Roles (assumption until START confirms them)

|                                     | Admin                       | Member         | Participant   |
| ----------------------------------- | --------------------------- | -------------- | ------------- |
| See events                          | all                         | all            | public only   |
| Enrol                               | yes                         | yes            | public events |
| Create events                       | yes                         | yes            | no            |
| Edit events                         | all                         | only their own | no            |
| Delete events                       | yes                         | no             | no            |
| Read announcements and questions    | yes                         | yes            | yes           |
| Read posts                          | yes                         | yes            | no            |
| Ask a question                      | yes                         | yes            | yes           |
| Write a post or announcement, reply | yes                         | yes            | no            |
| Edit, delete posts                  | yes                         | no             | no            |
| Use the event helper                | yes                         | no             | no            |
| Manage roles                        | yes (one admin must remain) | no             | no            |

In the local demo the login is for showing the roles. The accounts are in
`src/lib/core/demo-accounts.ts`, ship inside the app and protect nothing.

## Event helper (simulated, no live AI)

An admin pastes notes. Plain code reads title, date, time, place and link, flags what is
missing or unclear, and fills a WhatsApp message, an email and a social caption. The admin
corrects the facts and confirms flagged ones before publishing. Nothing is sent.

| It understands                    | Examples                                                                                                 |
| --------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Labelled lines, English or German | `Title:`, `Date:`, `Time:`, `When:`, `Place:`, `Where:`, `Link:`, `Titel:`, `Datum:`, `Uhrzeit:`, `Ort:` |
| Title without a label             | the first line, flagged to be checked                                                                    |
| Dates                             | `2026-12-03`, `03.12.2026`, `3 December 2026`, `December 3, 2026`, `3. Dezember 2026`                    |
| Times                             | `18:00`, `18:00-20:00`, `6 pm`, `6-8 pm`, `18 Uhr`, `18.00 Uhr`                                          |
| Place                             | only from a labelled line                                                                                |
| Link                              | starting with `https://` or `http://`                                                                    |

It leaves a fact empty, and says why, for: a missing year, "next Thursday", two dates or
times, slash dates, a weekday that does not fit the date, "to be announced". It reads only
what is listed above; other wording may be missed, so check the fields.

The reader is `src/lib/event-helper/extract.ts` and the templates are
`messages.ts` beside it, so either can be swapped.

### Cases

`cases/samples.json` holds our own sample notes, all marked unconfirmed. Real cases, with
the answer START confirmed and who confirmed it, are still needed. When the first one
arrives, `cases/cases.json` and its check move from the kit's painting helper to the event
helper, and the painting cases are retired as [KIT.md](KIT.md) describes.

## Calendar

**Add to Google Calendar** opens Google's new-event page with the event filled in. The app
does not sign in to Google; Google may ask the person to. **Download .ics** makes a file for
any calendar program, with times written in UTC. If an event has no end time, none is made
up: the entry starts and ends at the start time, and the app says so.

## The three START features (our ideas, unconfirmed)

Local demo only: they have no database tables yet, so the Supabase version hides them.

| Feature       | Who                | Rules                                                                                                                                                                                                                         |
| ------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Run it again  | admins and members | Handover notes are for organisers; participants never see them. An admin or the event's creator writes them. A new run needs a new date, starts with nobody enrolled and an unticked checklist, and links to the old lessons. |
| Pitch room    | everyone           | Participants see and change only their own pitch. Members and admins see all and give feedback (three scores and two notes), never on their own. One feedback per person.                                                     |
| Ask and offer | everyone           | An entry has one to four skills. Open asks and offers by different people that share a skill are matched. Nobody answers their own entry; the author or an admin closes or deletes it.                                        |

The rules are in `src/lib/core/features.ts` and checked by `checks/features.mjs`.

## Voice rooms

Three LiveKit voice rooms on the Community page, for every role. Switched off until a token
server ID or token address is set ([LIVEKIT.md](LIVEKIT.md)). People join muted; the app
records nothing; there is no moderation. Live voice goes beyond the first brief, which
ruled out live chat; we added it because the team asked for it. The checks cover settings
and the local token server, not a real call.

## Find events

Real events from three outside sources, gathered every six hours by the pipeline and
filtered in the browser. This goes beyond the first brief, which ruled out outside APIs;
we added it because the team asked for it. See [DISCOVERY.md](DISCOVERY.md).

## Look and feel

Dark by default with a light theme. The Prompt typeface (open licence) is built into the
app. Colours, glass cards, pill buttons, the ticker, the countdown and the blinking
underscore follow [startnuremberg.com](https://startnuremberg.com/). No logo or image is
taken from that site. People who ask their device for less motion get none.

## Confirmation emails

After enrolling, the app shows the email a person would get, labelled as simulated. Nothing
is sent. Real email needs a server-side function and a mail service with a secret key,
which a static site cannot hold.

## Pictures

A chosen picture is shrunk in the browser and saved inside the post. Redrawing it drops
hidden details such as the place it was taken. In the demo, a full browser storage refuses
the post instead of losing it.

## Where things are

| Folder                                        | What                                                                    |
| --------------------------------------------- | ----------------------------------------------------------------------- |
| `src/lib/core/`                               | Roles, permissions, limits, data shapes, sample data. Plain TypeScript. |
| `src/lib/data/`                               | Data access: one backend for the local demo, one for Supabase.          |
| `src/lib/event-helper/`                       | Reads event notes and writes the messages.                              |
| `src/lib/calendar/`                           | Makes the Google Calendar link and the `.ics` file.                     |
| `src/lib/discovery/`, `tools/sync-events.mjs` | Find events: model, sources, synchronisation and search.                |
| `src/components/`, `src/app/`                 | Screens.                                                                |
| `supabase/`                                   | Database tables and rules, and optional sample events.                  |
| `checks/`                                     | The kit's checks and the app's checks.                                  |
| `site/`                                       | The kit's painting helper. It is checked but no longer published.       |

## Deploy

A push to `main` runs the pipeline. Only a change that passes every check is published to
GitHub Pages, under `/<repository name>/`.
