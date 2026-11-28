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

The menu holds the pages and controls. On a phone or a narrow window, open it with the
button at the top left.

1. Under **Demo: viewing as**, switch between Admin, Member and Participant.
2. Open **Community** and press **Add post**. A participant can ask a question. Members and
   admins can also write a post or an announcement.
3. As an admin, open **Roles** and change what a sample person may do.
4. Switch between the light and dark theme.
5. Press your name at the bottom of the menu to edit your profile.
6. Press **Reset demo** to get the sample data back.

## What works and what does not

| Works | Not built yet |
| --- | --- |
| Role switcher and role permissions | Replying to posts |
| Event list | Event details, creating and editing events, RSVP |
| Community posts, questions and announcements | The event helper that drafts announcements |
| Sidebar, light and dark theme, profile | Calendar link and `.ics` download |
| Optional login with Supabase (see below) | |

The role permissions are our assumption until START confirms them. The login version has
been tested against a local stand-in, not yet against a real Supabase project.

## Optional: real accounts

With two Supabase settings in `.env.local`, the app asks people to log in or create an
account instead of showing the role switcher. Follow [SUPABASE.md](SUPABASE.md). Use test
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

| What you see | What to do |
| --- | --- |
| `the database rules check did not finish` | Run `npm ci`, then the checks again. |
| An error about `.ts` files or an unsupported Node version | Install Node.js 22.18 or newer. |
| A login screen instead of the demo | Empty the two lines in `.env.local`, then restart `npm run dev`. |
| Old sample data | Press **Reset demo** in the menu. |

## More

| File | What it holds |
| --- | --- |
| [APP.md](APP.md) | How the app is built, the checks and the role table. |
| [SUPABASE.md](SUPABASE.md) | Setting up login and the database. |
| [KIT.md](KIT.md) | The original notes of the anti-slop starter kit this project is built on. |
| [CLAUDE.md](CLAUDE.md) | Rules for Claude Code. It still describes the kit's painting example. |

## Licence

MIT. See [LICENSE](LICENSE).
