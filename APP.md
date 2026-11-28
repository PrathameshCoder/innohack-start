# START Hub

A demo-only community hub prototype for START Nuremberg, built on the anti-slop starter
kit. To clone and run it, see [README.md](README.md). The kit's own notes are in
[KIT.md](KIT.md).

## Two modes

The mode is chosen when the app is built.

| | Local demo (default) | With Supabase |
| --- | --- | --- |
| Turned on by | nothing | two values in `.env.local`, see [SUPABASE.md](SUPABASE.md) |
| Login | none; a role switcher | log in and create account |
| Data | sample data in localStorage, **Reset demo** | shared Supabase database |
| Who enforces the roles | the app only | the database rules |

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

| Check | What it proves |
| --- | --- |
| Self-test | Each check below can still fail. |
| Real cases | The kit's four painting cases, still running until START cases replace them. |
| Confirmed answers | No confirmed answer changed without a new confirmation. |
| Role permissions | The app lets each role do exactly what the table says. **Our assumption, not confirmed by START.** |
| Demo data | Saving and reset work, damaged data is reported, sample data holds no personal details. |
| Database rules | `supabase/schema.sql`, run in a local Postgres, agrees with the app's rules and blocks the usual ways around them. It is not a test of your live Supabase project. |
| Secret keys | No secret database key is in the files that get published. |
| Slop scan | No filler or unfinished markers in `site/`, `src/` or `public/`. |
| Built app | Every page is built, says "Demo mode", uses the right base path, loads no scripts or styles from other servers and holds no secret key. |

## Roles (assumption until START confirms them)

| | Admin | Member | Participant |
| --- | --- | --- | --- |
| See events | all | all | public only |
| RSVP | yes | yes | public events |
| Create, edit, delete events | yes | no | no |
| Read announcements and questions | yes | yes | yes |
| Read posts | yes | yes | no |
| Ask a question | yes | yes | yes |
| Write a post or announcement, reply | yes | yes | no |
| Edit, delete posts | yes | no | no |
| Manage roles | yes (one admin must remain) | no | no |

In the local demo the role switcher is a demo tool. It is not a login and protects nothing.

## Where things are

| Folder | What |
| --- | --- |
| `src/lib/core/` | Roles, permissions, limits, data shapes, sample data. Plain TypeScript. |
| `src/lib/data/` | Data access: one backend for the local demo, one for Supabase. |
| `src/components/`, `src/app/` | Screens. |
| `supabase/` | Database tables and rules, and optional sample events. |
| `checks/` | The kit's checks and the app's checks. |
| `site/` | The kit's painting helper. It is checked but no longer published. |

## Deploy

A push to `main` runs the pipeline. Only a change that passes every check is published to
GitHub Pages, under `/<repository name>/`.
