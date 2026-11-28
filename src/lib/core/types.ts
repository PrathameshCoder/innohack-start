// The shapes of everything the app stores. Plain types only, so the checks can
// import the core modules straight into Node.

export type Role = "admin" | "member" | "participant";
export type Visibility = "public" | "members";
export type PostKind = "post" | "question" | "announcement";

export interface Person {
  id: string;
  name: string;
  role: Role;
  about?: string; // a short line the person wrote about themselves
}

// date and times are wall-clock values in Europe/Berlin.
export interface EventItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string | null; // HH:MM, null when nobody gave one
  place: string;
  link: string | null;
  description: string;
  visibility: Visibility;
  rsvps: string[]; // ids of the people who are going
  createdBy?: string | null; // person id of whoever made the event
}

export interface Reply {
  id: string;
  authorId: string;
  body: string;
  createdAt: string; // ISO timestamp
}

export interface Post {
  id: string;
  kind: PostKind;
  title: string;
  body: string;
  authorId: string;
  createdAt: string; // ISO timestamp
  image?: string | null; // a small picture as a data: address
  replies: Reply[];
}

export interface AppData {
  version: 1;
  currentPersonId: string;
  people: Person[];
  events: EventItem[];
  posts: Post[];
}
