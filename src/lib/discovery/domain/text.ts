// Text and links from outside, made safe and comparable.

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

const TAG = /<\/?[a-z!][^<>]*>/gi;

// Plain text only: tags are removed (encoded ones too), entities decoded, control
// characters dropped. The screens show the result as text, never as HTML.
export function cleanText(value: unknown, max = 600): string | null {
  if (typeof value !== "string") return null;
  const text = value
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(TAG, " ")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, code: string) => {
      if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? all;
      const point = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return point > 31 && point < 0x10ffff && point !== 60 && point !== 62 ? String.fromCodePoint(point) : " ";
    })
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, " ")
    .replace(TAG, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return null;
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

// Only ordinary web addresses, so a link from a provider can never run code.
export function cleanUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2000) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

// Lower case, without accents, punctuation or emoji.
export const plain = (value: string) =>
  value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
