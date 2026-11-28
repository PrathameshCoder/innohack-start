// Turns database rows (supabase/schema.sql) into the app's data shapes.
import type { AppData, PostKind, Role, Visibility } from "../core/types.ts";

export interface Rows {
  profiles: { id: string; name: string; about: string; role: Role }[];
  events: {
    id: string;
    title: string;
    date: string;
    start_time: string;
    end_time: string | null;
    place: string;
    link: string | null;
    description: string;
    visibility: Visibility;
    created_by: string | null;
  }[];
  rsvps: { event_id: string; user_id: string }[];
  posts: {
    id: string;
    kind: PostKind;
    title: string;
    body: string;
    image: string | null;
    author_id: string;
    created_at: string;
  }[];
  replies: { id: string; post_id: string; author_id: string; body: string; created_at: string }[];
}

// The columns the app reads. checks/database-rules.mjs reads the same ones.
export const COLUMNS: Record<keyof Rows, string> = {
  profiles: "id, name, about, role",
  events: "id, title, date, start_time, end_time, place, link, description, visibility, created_by",
  rsvps: "event_id, user_id",
  posts: "id, kind, title, body, image, author_id, created_at",
  replies: "id, post_id, author_id, body, created_at",
};

// "18:00:00" -> "18:00"
const clock = (time: string) => time.slice(0, 5);
// One shape for timestamps, so sorting them as text is correct.
const stamp = (time: string) => new Date(time).toISOString();

export function toAppData(userId: string, rows: Rows): AppData {
  return {
    version: 1,
    currentPersonId: userId,
    // The pitch room and the board are in the local demo only for now.
    pitches: [],
    board: [],
    people: rows.profiles.map(({ id, name, about, role }) => ({ id, name, about, role })),
    events: rows.events.map((e) => ({
      id: e.id,
      title: e.title,
      date: e.date,
      startTime: clock(e.start_time),
      endTime: e.end_time ? clock(e.end_time) : null,
      place: e.place,
      link: e.link,
      description: e.description,
      visibility: e.visibility,
      createdBy: e.created_by,
      rsvps: rows.rsvps.filter((r) => r.event_id === e.id).map((r) => r.user_id),
    })),
    posts: rows.posts.map((p) => ({
      id: p.id,
      kind: p.kind,
      title: p.title,
      body: p.body,
      image: p.image,
      authorId: p.author_id,
      createdAt: stamp(p.created_at),
      replies: rows.replies
        .filter((r) => r.post_id === p.id)
        .map((r) => ({ id: r.id, authorId: r.author_id, body: r.body, createdAt: stamp(r.created_at) })),
    })),
  };
}
