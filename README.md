# START Hub

A demo-only community hub prototype for START Nuremberg, a student start-up initiative.
It is a hackathon project, not an official START service. All sample data is made up.

## Run the demo

You need [Git](https://git-scm.com/downloads) and [Node.js](https://nodejs.org/) 22.18 or
newer. Check your version with `node --version`.

```
git clone https://github.com/PrathameshCoder/innohack-start.git
cd innohack-start
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). If the terminal prints a different
address, use that one. Stop the app with `Ctrl+C`.

No account, database or key is needed. The demo saves its data in your browser.

## Try it

The app opens on a login page with three demo accounts, one each for **Admin**, **Member**
and **Participant**. Press **Log in** next to one of them. The details are made up, live in
[`src/lib/core/demo-accounts.ts`](src/lib/core/demo-accounts.ts) and protect nothing.

Each browser tab logs in separately, so two tabs can show two roles at once. The menu holds
the pages, **Log out** and the theme switch. On a phone or a narrow window, open it with the
button at the top left.

1. As **Participant**, open **Events**, press **Show details**, then **Enrol me**. The count
   goes up and a confirmation email is shown. It is simulated: nothing is sent. From there,
   or from the details, use **Add to Google Calendar** or **Download .ics**.
2. As **Member**, press **Add event**. You can edit the events you made, such as Founder
   Breakfast, but not other people's.
3. As **Admin**, open **Event helper**, press **Use sample notes**, then **Read notes**.
   Check the facts, press **Publish event** and copy the WhatsApp message, email and social
   caption. It is a simulated helper with no live AI.
4. Still as **Admin**, edit or delete any event, and open **Roles** to change what a person
   may do.
5. Open **Community** and press **Add post**. You can add a picture. A participant can only
   ask a question.
6. Press your name at the bottom of the menu to edit your profile.
7. Press **Reset demo** to get the sample data back.

### The three START features

These are our own ideas, not yet confirmed with START. They work in the local demo only.

- **Run it again** (admin or member): open **Events**, scroll to **Past**, press **Run it
  again** on Welcome Evening and choose a new date. The checklist comes along unticked and
  the lessons from last time are shown.
- **Pitch room**: post a pitch, tick off preparation steps, and as a member give scored
  feedback. A participant sees only their own pitch. The preparation list is our suggestion,
  not official competition rules.
- **Ask and offer**: say what you need or can do. Entries that share a skill are matched.

The look follows [startnuremberg.com](https://startnuremberg.com/) (typeface, colours,
motion). No logo or image is taken from it, and this is not an official START product.

### Voice rooms (optional)

The **Community** page has three voice rooms: Idea corner, Find a co-founder and Pitch
warm-up. They are switched off until a LiveKit setting is added. No Docker is needed:
follow [LIVEKIT.md](LIVEKIT.md).

### Find events (real listings)

**Find events** shows upcoming hackathons, start-up events and meetups from FounderCal,
Hackalendar and HackTrack EU, refreshed about every six hours. Unlike the rest of the demo,
these are real events from other sites. How it works, the sources' terms and its limits:
[DISCOVERY.md](DISCOVERY.md).

## What works and what does not

| Works                                               | Not built yet                  |
| --------------------------------------------------- | ------------------------------ |
| Demo login and logout, role permissions             | Replying to posts              |
| Event helper that drafts announcements (admin)      | Sending real email or messages |
| Event details, add and edit, delete (admin)         |                                |
| Google Calendar link and `.ics` download            |                                |
| Enrolling, with a count of who is going             |                                |
| Simulated confirmation email                        |                                |
| Community posts, questions, announcements, pictures |                                |
| Sidebar, light and dark theme, profile              |                                |
| Optional real accounts with Supabase (see below)    |                                |

The role permissions are our assumption until START confirms them. The Supabase database
rules are tested locally. The Supabase version has not been tried against a real Supabase
project.

## Optional: real accounts

With two Supabase settings in `.env.local`, the app uses real accounts instead of the
demo logins. Follow [SUPABASE.md](SUPABASE.md). Use test
addresses and made-up names.

## Before you push

Run these after `npm ci`:

```
node checks/all.mjs
npm run lint
npm run typecheck
npm run build
node checks/build-output.mjs
```

Every push to `main` runs the checks on GitHub. A change that fails them is not published.
Publishing also needs GitHub Pages switched on: **Settings**, **Pages**, **Source**,
**GitHub Actions**.

## When something goes wrong

| What you see                                              | What to do                                                       |
| --------------------------------------------------------- | ---------------------------------------------------------------- |
| `the database rules check did not finish`                 | Run `npm ci`, then the checks again.                             |
| An error about `.ts` files or an unsupported Node version | Install Node.js 22.18 or newer.                                  |
| No demo accounts on the login page                        | Empty the two lines in `.env.local`, then restart `npm run dev`. |
| Old sample data, or a member cannot edit any event        | Log in and press **Reset demo** in the menu.                     |

## More

| File                         | What it holds                                                             |
| ---------------------------- | ------------------------------------------------------------------------- |
| [APP.md](APP.md)             | How the app is built, the checks and the role table.                      |
| [SUPABASE.md](SUPABASE.md)   | Setting up login and the database.                                        |
| [DISCOVERY.md](DISCOVERY.md) | Find events: sources, synchronisation and limits.                         |
| [KIT.md](KIT.md)             | The original notes of the anti-slop starter kit this project is built on. |
| [CLAUDE.md](CLAUDE.md)       | Rules for Claude Code. It still describes the kit's painting example.     |

## Licence

MIT. See [LICENSE](LICENSE).
