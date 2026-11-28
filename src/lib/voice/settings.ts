// Where the app gets its permission slip (token) to join a voice room.
// Both values are public. A LiveKit API secret must never reach the browser.
export type VoiceSettings =
  | { source: "off"; problem: string | null }
  // LiveKit Cloud's "Development token server": for trying things out only.
  | { source: "development"; id: string }
  // A token server of your own, such as tools/voice-token-server.mjs.
  | { source: "endpoint"; url: string };

// Tokens may travel unencrypted only to this same computer.
function isSafeEndpoint(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol === "https:") return true;
    return url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
  } catch {
    return false;
  }
}

export function voiceSettings(tokenServerId: string, tokenUrl: string): VoiceSettings {
  const url = tokenUrl.trim();
  const id = tokenServerId.trim();
  if (url) {
    return isSafeEndpoint(url)
      ? { source: "endpoint", url }
      : { source: "off", problem: "The token address must start with https://, or be on this computer." };
  }
  if (!id) return { source: "off", problem: null };
  return /^[A-Za-z0-9-]{6,100}$/.test(id)
    ? { source: "development", id }
    : { source: "off", problem: "The token server ID does not look right." };
}
