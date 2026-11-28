// The voice rooms on the Community page. A fixed list keeps people in few places.
export const VOICE_ROOMS = [
  { id: "ideas", name: "Idea corner", about: "Talk through a new idea before it is ready." },
  { id: "cofounders", name: "Find a co-founder", about: "Say what you are building and who you are looking for." },
  { id: "pitch", name: "Pitch warm-up", about: "Practise your pitch out loud and hear reactions." },
] as const;

export type VoiceRoomId = (typeof VOICE_ROOMS)[number]["id"];

// The prefix keeps these rooms apart from anything else in the same LiveKit project.
export const ROOM_PREFIX = "start-hub-";
export const roomName = (id: VoiceRoomId) => `${ROOM_PREFIX}${id}`;

// Each visit gets its own identity, so the same person in two tabs does not push
// themselves out. The identity holds no personal details.
export function participantFor(name: string, random: string) {
  return {
    participantName: name.trim().slice(0, 60) || "Guest",
    participantIdentity: `visitor-${random.replace(/[^A-Za-z0-9]/g, "").slice(0, 24)}`,
  };
}
