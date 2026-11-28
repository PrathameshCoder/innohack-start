# START Hub

A demo-only community hub prototype for START Nuremberg, built on the anti-slop starter
kit. The kit's own notes are in [README.md](README.md).

Everything is sample data saved in your browser's localStorage. There is no database,
login, API or paid service. **Reset demo** puts the sample data back.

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
| Role permissions | Each role may do exactly what the table says. **Our assumption, not confirmed by START.** |
| Demo data | Saving and reset work, damaged data is reported, sample data holds no personal details. |
| Slop scan | No filler or unfinished markers in `site/`, `src/` or `public/`. |
| Built app | Every page is built, says "Demo mode", uses the right base path and loads nothing from other servers. |

## Roles (assumption until START confirms them)

| | Admin | Member | Participant |
| --- | --- | --- | --- |
| See events | all | all | public only |
| RSVP | yes | yes | public events |
| Create, edit, delete events | yes | no | no |
| See community | all | all | questions only |
| Post and reply | yes | yes | no |
| Ask a question | yes | yes | yes |
| Edit, delete posts | yes | no | no |
| Manage roles | yes (one admin must remain) | no | no |

The role switcher is a demo tool. It is not a login and protects nothing.

## Where things are

| Folder | What |
| --- | --- |
| `src/lib/core/` | Roles, permissions, data shapes, sample data. Plain TypeScript. |
| `src/lib/data/` | Data access. Replace `store.ts` to use a database. |
| `src/components/`, `src/app/` | Screens. |
| `checks/` | The kit's checks and the app's checks. |
| `site/` | The kit's painting helper. It is checked but no longer published. |

## Deploy

A push to `main` runs the pipeline. Only a change that passes every check is published to
GitHub Pages, under `/<repository name>/`.
