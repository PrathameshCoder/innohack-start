// Check: the database rules.
// Runs supabase/schema.sql in a real Postgres (PGlite, in memory, no network),
// signs in as each role and tries every action. The database must agree with
// src/lib/core/permissions.ts, and the usual ways around the rules must fail.
// This stands in for Supabase's sign-in; it does not test a live project.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { POST_KINDS, ROLES, can, canCreate } from "../src/lib/core/permissions.ts";
import { LIMITS } from "../src/lib/core/validation.ts";
import { COLUMNS, toAppData } from "../src/lib/data/rows.ts";
import { isAppData } from "../src/lib/data/store.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (name) => readFileSync(join(root, "supabase", name), "utf8");

// What Supabase provides before our schema runs, including its open default grants:
// our schema has to take those away itself.
const SUPABASE_STAND_IN = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}'::jsonb);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
`;

const USER = {
  admin: "10000000-0000-4000-8000-000000000001",
  member: "10000000-0000-4000-8000-000000000002",
  participant: "10000000-0000-4000-8000-000000000003",
  other: "10000000-0000-4000-8000-000000000004",
};
const EVENT = {
  public: "00000000-0000-4000-8000-000000000001",
  members: "00000000-0000-4000-8000-000000000003",
};
// One event made by each role, to test "only your own".
const OWN = Object.fromEntries(ROLES.map((role, i) => [role, `30000000-0000-4000-8000-00000000000${i + 1}`]));
const POST = Object.fromEntries(POST_KINDS.map((kind, i) => [kind, `20000000-0000-4000-8000-00000000000${i + 1}`]));

export async function databaseCheck(schema = read("schema.sql")) {
  const problems = [];
  let total = 0;
  let passed = 0;
  const expect = (name, ok) => {
    total += 1;
    if (ok) passed += 1;
    else problems.push(name);
  };

  const db = new PGlite();
  try {
    await db.exec(SUPABASE_STAND_IN);
    await db.exec(schema);
    await db.exec(schema); // running it a second time must work

    // New accounts, one of them asking for the admin role in the sign-up form.
    for (const [name, id] of Object.entries(USER)) {
      await db.query("insert into auth.users (id, raw_user_meta_data) values ($1, $2)", [
        id,
        JSON.stringify({ name: `${name} sample`, role: "admin" }),
      ]);
    }
    const profiles = (await db.query("select role, name from public.profiles")).rows;
    expect("every new account should get a profile", profiles.length === Object.keys(USER).length);
    expect(
      "a new account must start as participant, whatever the sign-up form says",
      profiles.every((p) => p.role === "participant"),
    );
    await db.query("update public.profiles set role = 'admin' where id = $1", [USER.admin]);
    await db.query("update public.profiles set role = 'member' where id in ($1, $2)", [USER.member, USER.other]);

    await db.exec(read("sample-events.sql"));
    await db.exec(read("sample-events.sql"));
    for (const role of ROLES) {
      await db.query(
        "insert into public.events (id, title, date, start_time, place, visibility, created_by) values ($1, 't', '2027-03-01', '18:00', 'p', 'public', $2)",
        [OWN[role], USER[role]],
      );
    }
    await db.query("insert into public.rsvps (event_id, user_id) values ($1, $2)", [EVENT.public, USER.other]);
    for (const kind of POST_KINDS) {
      await db.query("insert into public.posts (id, kind, title, body, author_id) values ($1, $2, 't', 'b', $3)", [
        POST[kind],
        kind,
        USER.other,
      ]);
      await db.query("insert into public.replies (post_id, author_id, body) values ($1, $2, 'r')", [
        POST[kind],
        USER.other,
      ]);
    }

    // Tries one statement as a signed-in person (or a visitor), then undoes it.
    // True when it ran and touched or returned at least one row.
    async function tries(userId, sql, params = []) {
      await db.exec("begin");
      try {
        if (userId) {
          await db.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
          await db.exec("set local role authenticated");
        } else {
          await db.exec("set local role anon");
        }
        const result = await db.query(sql, params);
        return result.rows.length > 0 || (result.affectedRows ?? 0) > 0;
      } catch {
        return false;
      } finally {
        await db.exec("rollback");
      }
    }

    const newPost = "insert into public.posts (kind, title, body) values ($1, 't', 'b')";

    for (const role of ROLES) {
      const me = USER[role];
      const same = async (label, expected, sql, params) => {
        const actual = await tries(me, sql, params);
        expect(
          `database: ${role} ${expected ? "should be allowed" : "must be refused"}: ${label}`,
          actual === expected,
        );
      };

      for (const visibility of ["public", "members"]) {
        const subject = { visibility };
        await same(
          `see a ${visibility} event`,
          can(role, "event.view", subject),
          "select 1 from public.events where id = $1",
          [EVENT[visibility]],
        );
        await same(
          `RSVP to a ${visibility} event`,
          can(role, "event.rsvp", subject),
          "insert into public.rsvps (event_id) values ($1)",
          [EVENT[visibility]],
        );
      }
      await same(
        "create an event",
        can(role, "event.create"),
        "insert into public.events (title, date, start_time, place) values ('t', '2027-02-01', '18:00', 'p')",
      );
      await same(
        "edit someone else's event",
        can(role, "event.edit", { own: false }),
        "update public.events set title = 'x' where id = $1",
        [EVENT.public],
      );
      await same(
        "edit an event they made",
        can(role, "event.edit", { own: true }),
        "update public.events set title = 'x' where id = $1",
        [OWN[role]],
      );
      await same("delete an event", can(role, "event.delete"), "delete from public.events where id = $1", [
        EVENT.public,
      ]);
      await same("delete an event they made", can(role, "event.delete"), "delete from public.events where id = $1", [
        OWN[role],
      ]);
      await same(
        "withdraw their own RSVP",
        true,
        "with mine as (insert into public.rsvps (event_id) values ($1) returning 1) select * from mine",
        [OWN[role]],
      );
      expect(
        `database: ${role} must not create an event in someone else's name`,
        !(await tries(
          me,
          "insert into public.events (title, date, start_time, place, created_by) values ('t', '2027-02-01', '18:00', 'p', $1)",
          [USER.other],
        )),
      );
      expect(
        `database: ${role} must not hand an event to someone else`,
        !(await tries(me, "update public.events set created_by = $1 where id = $2", [USER.other, OWN[role]])),
      );
      expect(
        `database: ${role} must not remove someone else's RSVP`,
        !(await tries(me, "delete from public.rsvps where user_id = $1", [USER.other])),
      );

      for (const kind of POST_KINDS) {
        await same(`read a ${kind}`, can(role, "post.view", { kind }), "select 1 from public.posts where id = $1", [
          POST[kind],
        ]);
        await same(
          `read replies to a ${kind}`,
          can(role, "post.view", { kind }),
          "select 1 from public.replies where post_id = $1",
          [POST[kind]],
        );
        await same(`write a ${kind}`, canCreate(role, kind), newPost, [kind]);
      }
      await same("reply", can(role, "reply.create"), "insert into public.replies (post_id, body) values ($1, 'r')", [
        POST.question,
      ]);
      await same("edit a post", can(role, "post.edit"), "update public.posts set title = 'x' where id = $1", [
        POST.question,
      ]);
      await same("delete a post", can(role, "post.delete"), "delete from public.posts where id = $1", [POST.question]);
      await same("change a role", can(role, "roles.manage"), "select public.set_role($1, 'member')", [
        USER.participant,
      ]);

      // The ways around the rules.
      await same(
        "change their own profile text",
        true,
        "update public.profiles set name = 'New Sample', about = 'hi' where id = $1",
        [me],
      );
      expect(
        `database: ${role} must not edit someone else's profile`,
        !(await tries(me, "update public.profiles set name = 'x' where id = $1", [USER.other])),
      );
      expect(
        `database: ${role} must not write the role column directly`,
        !(await tries(me, "update public.profiles set role = 'admin' where id = $1", [me])),
      );
      expect(
        `database: ${role} must not post in someone else's name`,
        !(await tries(me, "insert into public.posts (kind, title, body, author_id) values ('question', 't', 'b', $1)", [
          USER.other,
        ])),
      );
      expect(
        `database: ${role} must not RSVP for someone else`,
        !(await tries(me, "insert into public.rsvps (event_id, user_id) values ($1, $2)", [EVENT.public, USER.other])),
      );
      expect(
        `database: ${role} must not add a profile`,
        !(await tries(me, "insert into public.profiles (id, name, role) values (gen_random_uuid(), 'x', 'admin')")),
      );
    }

    expect(
      "database: the only admin must not be able to lose the admin role",
      !(await tries(USER.admin, "select public.set_role($1, 'member')", [USER.admin])),
    );
    expect(
      "database: a role that does not exist must be refused",
      !(await tries(USER.admin, "select public.set_role($1, 'owner')", [USER.member])),
    );

    for (const table of ["profiles", "events", "rsvps", "posts", "replies"]) {
      expect(
        `database: a signed-out visitor must not read ${table}`,
        !(await tries(null, `select 1 from public.${table} limit 1`)),
      );
    }
    expect("database: a signed-out visitor must not write a post", !(await tries(null, newPost, ["question"])));
    expect(
      "database: a signed-out visitor must not change a role",
      !(await tries(null, "select public.set_role($1, 'admin')", [USER.participant])),
    );

    // The same length limits as the app.
    const post = "insert into public.posts (kind, title, body) values ('question', $1, $2)";
    const profile = "update public.profiles set name = $1, about = $2 where id = $3";
    const long = (n) => "a".repeat(n);
    expect(
      "database: text at the limits should be accepted",
      (await tries(USER.member, post, [long(LIMITS.title), long(LIMITS.body)])) &&
        (await tries(USER.member, profile, [long(LIMITS.name), long(LIMITS.about), USER.member])),
    );
    expect(
      "database: a title over the limit must be refused",
      !(await tries(USER.member, post, [long(LIMITS.title + 1), "b"])),
    );
    expect(
      "database: a message over the limit must be refused",
      !(await tries(USER.member, post, ["t", long(LIMITS.body + 1)])),
    );
    expect("database: an empty title must be refused", !(await tries(USER.member, post, ["", "b"])));
    expect(
      "database: a name over the limit must be refused",
      !(await tries(USER.member, profile, [long(LIMITS.name + 1), "", USER.member])),
    );
    expect(
      "database: an about line over the limit must be refused",
      !(await tries(USER.member, profile, ["n", long(LIMITS.about + 1), USER.member])),
    );
    expect(
      "database: an event link that is not a web address must be refused",
      !(await tries(
        USER.admin,
        "insert into public.events (title, date, start_time, place, link) values ('t', '2027-02-01', '18:00', 'p', 'javascript:alert(1)')",
      )),
    );

    // The app reads these columns and turns the rows into its own shapes.
    const rows = {};
    for (const [table, columns] of Object.entries(COLUMNS)) {
      const result = await db.query(
        `select coalesce(json_agg(t), '[]') as list from (select ${columns} from public.${table}) t`,
      );
      rows[table] = result.rows[0].list;
    }
    const app = toAppData(USER.member, rows);
    expect("database: the app should be able to read what the database returns", isAppData(app));
    const breakfast = app.events.find((e) => e.id === EVENT.public);
    expect(
      "database: the app should learn who made an event",
      app.events.find((e) => e.id === OWN.member)?.createdBy === USER.member,
    );
    expect(
      "database: an event should keep its date and Berlin wall-clock times",
      breakfast?.date === "2026-12-05" && breakfast.startTime === "09:30" && breakfast.endTime === "11:00",
    );
    expect(
      "database: replies should arrive with their post",
      app.posts.length === POST_KINDS.length && app.posts.every((p) => p.replies.length === 1),
    );

    const picture = "insert into public.posts (kind, title, body, image) values ('question', 't', 'b', $1)";
    const jpeg = "data:image/jpeg;base64,";
    expect("database: a small picture should be accepted", await tries(USER.member, picture, [`${jpeg}AAAA`]));
    for (const [label, value] of [
      ["a web address", "https://start-hub.invalid/a.jpg"],
      ["code instead of a picture", "javascript:alert(1)"],
      ["an SVG picture", "data:image/svg+xml;base64,AAAA"],
      ["a picture over the limit", jpeg + "A".repeat(LIMITS.image)],
    ]) {
      expect(`database: ${label} must be refused as a picture`, !(await tries(USER.member, picture, [value])));
    }
    expect(
      "database: an event must not end before it starts",
      !(await tries(
        USER.admin,
        "insert into public.events (title, date, start_time, end_time, place) values ('t', '2027-02-01', '18:00', '17:00', 'p')",
      )),
    );

    const open = await db.query(
      "select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity",
    );
    expect("database: every table must have Row Level Security switched on", open.rows.length === 0);
  } finally {
    await db.close();
  }
  return { total, passed, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const schema = read("schema.sql");
  const result = await databaseCheck(schema);

  // The check must be able to fail: two weakened copies of the schema have to be caught.
  const noRules = schema.replace(/enable row level security/g, "disable row level security");
  const openGrants = schema.replace(/^revoke all on .*$/m, "");
  const broken = [];
  if (noRules === schema || (await databaseCheck(noRules)).problems.length === 0) {
    broken.push("a database without Row Level Security still passed. The database check has been weakened.");
  }
  if (openGrants === schema || (await databaseCheck(openGrants)).problems.length === 0) {
    broken.push("a database that lets people set their own role still passed. The database check has been weakened.");
  }

  console.log(`Database rules: ${result.passed} of ${result.total} as expected (tested locally, not on Supabase)`);
  for (const p of result.problems) console.log(`  WRONG  ${p}`);
  for (const p of broken) console.log(`  BROKEN ${p}`);
  process.exit(result.problems.length + broken.length === 0 ? 0 : 1);
}
