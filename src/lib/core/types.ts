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
  handover?: Handover | null; // organisers' notes for next time
  copiedFrom?: string | null; // the event this one runs again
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

export interface ChecklistItem {
  text: string;
  done: boolean;
}

export interface Handover {
  worked: string;
  change: string;
  checklist: ChecklistItem[];
}

export type PitchStage = "idea" | "prototype" | "users";

export interface Feedback {
  id: string;
  authorId: string;
  problem: number; // 1 to 5
  solution: number;
  delivery: number;
  strength: string;
  improve: string;
  createdAt: string;
}

export interface Pitch {
  id: string;
  team: string;
  oneLiner: string;
  problem: string;
  stage: PitchStage;
  authorId: string;
  createdAt: string;
  ready: string[]; // preparation steps ticked off
  feedback: Feedback[];
}

export type EntryKind = "ask" | "offer";

export interface BoardEntry {
  id: string;
  kind: EntryKind;
  title: string;
  details: string;
  tags: string[];
  authorId: string;
  createdAt: string;
  open: boolean;
  responses: string[]; // ids of the people who answered
}

export interface AppData {
  version: 1;
  currentPersonId: string;
  people: Person[];
  events: EventItem[];
  posts: Post[];
  pitches: Pitch[];
  board: BoardEntry[];
}
