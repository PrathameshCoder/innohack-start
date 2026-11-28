// Check: voice rooms are set up safely.
// Settings, room names and the local token server. It does not make a call: no
// LiveKit server runs during the checks.
import { createHmac } from "node:crypto";
import { fileURLToPath } from "node:url";
import { ROOM_PREFIX, VOICE_ROOMS, participantFor, roomName } from "../src/lib/voice/rooms.ts";
import { voiceSettings } from "../src/lib/voice/settings.ts";
import { readSettings, signToken } from "../tools/voice-token-server.mjs";

// tools: functions under test. The self-test passes broken ones on purpose.
export function voiceCheck(tools = {}) {
  const settings = tools.voiceSettings ?? voiceSettings;
  const sign = tools.signToken ?? signToken;
  const problems = [];
  let total = 0;
  let passed = 0;
  const expect = (name, ok) => {
    total += 1;
    if (ok) passed += 1;
    else problems.push(name);
  };
  const refused = (action) => {
    try {
      action();
      return false;
    } catch {
      return true;
    }
  };

  expect("without settings, voice rooms should be off", settings("", "").source === "off");
  expect("a token server ID should switch them on", settings(" token-server-abc123 ", "").source === "development");
  expect("an ID with odd characters should be refused", settings("not an id!", "").source === "off");
  expect(
    "an https token address should work",
    settings("", "https://tokens.start-hub.invalid/t").source === "endpoint",
  );
  expect(
    "a token address on this computer may use http",
    settings("", "http://localhost:8787/token").source === "endpoint",
  );
  expect("any other http address must be refused", settings("", "http://tokens.start-hub.invalid/t").source === "off");
  expect("code instead of an address must be refused", settings("", "javascript:alert(1)").source === "off");
  expect(
    "a bad address must not fall back to the development server",
    settings("token-server-abc123", "http://tokens.start-hub.invalid/t").source === "off",
  );

  const names = VOICE_ROOMS.map((room) => roomName(room.id));
  expect(
    "room names must be different and carry the prefix",
    new Set(names).size === names.length && names.every((n) => n.startsWith(ROOM_PREFIX)),
  );
  const person = participantFor("  Toni Sample  ", "12345,678-90");
  expect("a visitor should keep their display name", person.participantName === "Toni Sample");
  expect("an identity must hold no name or odd characters", /^visitor-\d+$/.test(person.participantIdentity));
  expect(
    "two visits should get two identities",
    participantFor("A", "111").participantIdentity !== participantFor("A", "222").participantIdentity,
  );

  const keys = { key: "devkey", secret: "secret" };
  const wanted = { room: roomName("ideas"), identity: "visitor-1", name: "Toni Sample" };
  let claims = null;
  let signed = false;
  try {
    const [head, body, signature] = sign(keys, wanted, 1_000_000_000).split(".");
    claims = JSON.parse(Buffer.from(body, "base64url").toString());
    signed = signature === createHmac("sha256", "secret").update(`${head}.${body}`).digest("base64url");
  } catch {
    // Reported below.
  }
  expect("the token must be signed with the secret", signed);
  expect("the token must be for the asked room only", claims?.video?.room === wanted.room && claims.video.roomJoin);
  expect(
    "the token must allow the microphone and nothing else to be sent",
    claims?.video?.canPublishSources?.join() === "microphone",
  );
  expect(
    "the token must not give control over rooms",
    claims && !claims.video.roomAdmin && !claims.video.roomCreate && !claims.video.roomList,
  );
  expect("the token must end within an hour", claims?.exp === 1_000_000 + 3600);
  expect("the token must not hold the secret", claims && !JSON.stringify(claims).includes('"secret"'));
  expect(
    "a room outside the app must be refused",
    refused(() => sign(keys, { ...wanted, room: "board-meeting" })),
  );
  expect(
    "a bad identity must be refused",
    refused(() => sign(keys, { ...wanted, identity: "a b" })),
  );

  expect("the development keys should work for a server on this computer", !refused(() => readSettings({})));
  expect(
    "a server elsewhere needs its own keys",
    refused(() => readSettings({ LIVEKIT_URL: "wss://voice.start-hub.invalid" })),
  );
  expect(
    "a server elsewhere must not use the development secret",
    refused(() =>
      readSettings({
        LIVEKIT_URL: "wss://voice.start-hub.invalid",
        LIVEKIT_API_KEY: "k",
        LIVEKIT_API_SECRET: "secret",
      }),
    ),
  );
  expect(
    "a look-alike local address must not count as this computer",
    refused(() => readSettings({ LIVEKIT_URL: "ws://localhost.start-hub.invalid" })),
  );

  return { total, passed, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = voiceCheck();
  console.log(`Voice rooms: ${result.passed} of ${result.total} setup checks correct (no call is made)`);
  for (const p of result.problems) console.log(`  WRONG  ${p}`);
  process.exit(result.problems.length === 0 ? 0 : 1);
}
