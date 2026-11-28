// A small token server for voice rooms, without Docker and without extra packages.
// It signs "you may join this room" slips for a LiveKit server you run yourself.
//
//   1. livekit-server --dev
//   2. node tools/voice-token-server.mjs
//   3. in .env.local: NEXT_PUBLIC_LIVEKIT_TOKEN_URL=http://localhost:8787/token
//
// It answers only on this computer and has no login. Before using it anywhere
// public, put it behind your own sign-in.
import { createHmac } from "node:crypto";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { ROOM_PREFIX } from "../src/lib/voice/rooms.ts";

const LOCAL = /^wss?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/;

export function readSettings(env) {
  const url = env.LIVEKIT_URL || "ws://127.0.0.1:7880";
  const local = LOCAL.test(url);
  // "devkey" and "secret" are LiveKit's published development keys: local only.
  const key = env.LIVEKIT_API_KEY || (local ? "devkey" : "");
  const secret = env.LIVEKIT_API_SECRET || (local ? "secret" : "");
  if (!key || !secret || (!local && secret === "secret")) {
    throw new Error("Set LIVEKIT_API_KEY and LIVEKIT_API_SECRET for a server that is not on this computer.");
  }
  return { url, key, secret };
}

const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

// A one-hour token that allows joining one START Hub room and sending sound only.
export function signToken({ key, secret }, { room, identity, name }, now = Date.now()) {
  if (typeof room !== "string" || !room.startsWith(ROOM_PREFIX) || room.length > 80) {
    throw new Error("Unknown room.");
  }
  if (typeof identity !== "string" || !/^[A-Za-z0-9-]{1,64}$/.test(identity)) throw new Error("Bad identity.");
  const seconds = Math.floor(now / 1000);
  const body = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    iss: key,
    sub: identity,
    name: String(name ?? "Guest").slice(0, 60),
    nbf: seconds - 10,
    exp: seconds + 3600,
    video: { room, roomJoin: true, canSubscribe: true, canPublish: true, canPublishSources: ["microphone"] },
  })}`;
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
}

// Only pages opened from this computer may ask.
const allowedOrigin = (origin) => /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin ?? "");

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const settings = readSettings(process.env);
  const port = Number(process.env.PORT || 8787);
  createServer(async (request, response) => {
    const origin = request.headers.origin;
    const headers = { "content-type": "application/json", vary: "origin" };
    if (allowedOrigin(origin)) {
      headers["access-control-allow-origin"] = origin;
      headers["access-control-allow-headers"] = "content-type";
      headers["access-control-allow-methods"] = "POST";
    }
    const reply = (status, value) => {
      response.writeHead(status, headers);
      response.end(value ? JSON.stringify(value) : "");
    };
    if (!allowedOrigin(origin)) return reply(403, { error: "Only pages on this computer may ask." });
    if (request.method === "OPTIONS") return reply(204);
    if (request.method !== "POST" || request.url !== "/token") return reply(404, { error: "Use POST /token." });
    try {
      let text = "";
      for await (const chunk of request) {
        text += chunk;
        if (text.length > 10_000) throw new Error("Request too large.");
      }
      const body = JSON.parse(text);
      const token = signToken(settings, {
        room: body.room_name,
        identity: body.participant_identity,
        name: body.participant_name,
      });
      return reply(201, { server_url: settings.url, participant_token: token });
    } catch (error) {
      return reply(400, { error: error.message });
    }
  }).listen(port, "127.0.0.1", () => console.log(`Voice tokens on http://localhost:${port}/token for ${settings.url}`));
}
