// Online mode: accounts and a shared database on Supabase. What each person may
// read and write is decided by the database rules in supabase/schema.sql.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ActionError, cleanEvent, cleanPost, cleanProfile, type EventInput } from "../core/validation.ts";
import type { AppState, OnlineBackend } from "./backend.ts";
import { COLUMNS, toAppData, type Rows } from "./rows.ts";

const NOT_SET_UP = "The database is not set up yet. Run supabase/schema.sql in your Supabase project, then try again.";

interface DatabaseError {
  message: string;
  code?: string;
}

function explain(error: DatabaseError): string {
  // The table or function is missing.
  if (["42P01", "PGRST202", "PGRST205"].includes(error.code ?? "")) return NOT_SET_UP;
  if (error.code === "42501") return "Your role is not allowed to do that.";
  if (/fetch|network/i.test(error.message)) return "The server cannot be reached. Check your connection.";
  // A column the newest version of the app expects is missing.
  if (["42703", "PGRST204"].includes(error.code ?? "")) return NOT_SET_UP;
  return error.message;
}

function eventColumns(input: EventInput) {
  const { startTime, endTime, ...rest } = cleanEvent(input);
  return { ...rest, start_time: startTime, end_time: endTime };
}

export function createSupabaseBackend(url: string, key: string): OnlineBackend {
  const listeners = new Set<() => void>();
  let state: AppState = { status: "loading" };
  let client: SupabaseClient | null = null;
  let user: { id: string; email: string | null } | null = null;
  let latestLoad = 0;

  function publish(next: AppState) {
    state = next;
    listeners.forEach((listener) => listener());
  }

  function connection(): SupabaseClient {
    if (!client) throw new ActionError("Not connected yet. Try again in a moment.");
    return client;
  }

  async function fetchRows(db: SupabaseClient): Promise<Rows> {
    const [profiles, events, rsvps, posts, replies] = await Promise.all([
      db.from("profiles").select(COLUMNS.profiles).order("name"),
      db.from("events").select(COLUMNS.events),
      db.from("rsvps").select(COLUMNS.rsvps),
      db.from("posts").select(COLUMNS.posts).order("created_at", { ascending: false }),
      db.from("replies").select(COLUMNS.replies).order("created_at"),
    ]);
    for (const result of [profiles, events, rsvps, posts, replies]) {
      if (result.error) throw new ActionError(explain(result.error));
    }
    return {
      profiles: profiles.data,
      events: events.data,
      rsvps: rsvps.data,
      posts: posts.data,
      replies: replies.data,
    } as unknown as Rows;
  }

  // quiet: keep what is on screen if refreshing fails.
  async function load(quiet = false) {
    const who = user;
    if (!who) return;
    const mine = ++latestLoad;
    try {
      const rows = await fetchRows(connection());
      if (mine !== latestLoad) return; // a newer load, or a logout, has taken over
      if (!rows.profiles.some((p) => p.id === who.id)) {
        publish({ status: "error", message: `Your account has no profile. ${NOT_SET_UP}` });
        return;
      }
      publish({ status: "ready", data: toAppData(who.id, rows), problem: null, email: who.email });
    } catch (error) {
      if (mine !== latestLoad || (quiet && state.status === "ready")) return;
      publish({ status: "error", message: error instanceof Error ? error.message : "Something went wrong." });
    }
  }

  function start() {
    if (client || typeof window === "undefined") return;
    try {
      client = createClient(url, key);
    } catch {
      publish({ status: "error", message: "The Supabase address or key in the settings is not valid." });
      return;
    }
    client.auth.onAuthStateChange((_event, session) => {
      // Supabase asks not to call it from inside this callback, hence the delay.
      setTimeout(() => {
        const next = session ? { id: session.user.id, email: session.user.email ?? null } : null;
        const samePerson = next && user?.id === next.id && state.status === "ready";
        user = next;
        if (!next) {
          latestLoad += 1;
          publish({ status: "signed-out" });
        } else if (!samePerson) {
          publish({ status: "loading" });
          void load();
        }
      }, 0);
    });
    // Show what others wrote when the person comes back to the app.
    window.addEventListener("focus", () => void load(true));
  }

  function check(error: DatabaseError | null) {
    if (error) throw new ActionError(explain(error));
  }

  return {
    mode: "online",
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      start();
      return () => listeners.delete(listener);
    },
    async signIn(email, password) {
      const { error } = await connection().auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new ActionError(explain(error));
    },
    async signUp(name, email, password) {
      const clean = cleanProfile({ name, about: "" });
      const { data, error } = await connection().auth.signUp({
        email: email.trim(),
        password,
        options: { data: { name: clean.name } },
      });
      if (error) throw new ActionError(explain(error));
      return data.session ? "signed-in" : "confirm-email";
    },
    async signOut() {
      const { error } = await connection().auth.signOut({ scope: "local" });
      if (error) throw new ActionError(explain(error));
    },
    retry() {
      publish({ status: "loading" });
      void load();
    },
    async saveEvent(id, input) {
      const events = connection().from("events");
      if (id === null) {
        check((await events.insert(eventColumns(input))).error);
      } else {
        const { data, error } = await events.update(eventColumns(input)).eq("id", id).select("id");
        check(error);
        // The database rules hide the row from people who may not change it.
        if (!data?.length) throw new ActionError("Only an admin or the person who made this event can edit it.");
      }
      await load(true);
    },
    async deleteEvent(id) {
      const { data, error } = await connection().from("events").delete().eq("id", id).select("id");
      check(error);
      if (!data?.length) throw new ActionError("Only an admin can delete events.");
      await load(true);
    },
    async setEnrolled(eventId, going) {
      if (!user) throw new ActionError("Please log in again.");
      const rsvps = connection().from("rsvps");
      const { error } = going
        ? await rsvps.insert({ event_id: eventId })
        : await rsvps.delete().eq("event_id", eventId).eq("user_id", user.id);
      // 23505: already enrolled, which is what was asked for.
      if (error?.code !== "23505") check(error);
      await load(true);
    },
    async createPost(input) {
      const { error } = await connection().from("posts").insert(cleanPost(input));
      check(error);
      await load(true);
    },
    async updateProfile(input) {
      if (!user) throw new ActionError("Please log in again.");
      const { data, error } = await connection()
        .from("profiles")
        .update(cleanProfile(input))
        .eq("id", user.id)
        .select("id");
      check(error);
      if (!data?.length) throw new ActionError("Your profile was not saved.");
      await load(true);
    },
    async changeRole(personId, role) {
      const { error } = await connection().rpc("set_role", { target: personId, new_role: role });
      check(error);
      await load(true);
    },
  };
}
