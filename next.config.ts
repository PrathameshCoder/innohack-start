import type { NextConfig } from "next";

// GitHub Pages serves a project site under /<repository name>. The pipeline sets
// NEXT_PUBLIC_BASE_PATH; on a laptop it is empty and the app lives at /.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// Everything named NEXT_PUBLIC_ ends up in the browser. A secret Supabase key there
// would hand every visitor the whole database, so refuse to build with one.
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";
const payload = Buffer.from(key.split(".")[1] ?? "", "base64url").toString();
if (key.startsWith("sb_secret_") || payload.includes('"service_role"')) {
  throw new Error(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY holds a SECRET key. Use the publishable key, and replace the secret key in Supabase.",
  );
}

// A LiveKit API key or secret signs room tokens. It belongs on a server, never here.
if (Object.keys(process.env).some((name) => /^NEXT_PUBLIC_LIVEKIT_.*(SECRET|API_KEY)/.test(name))) {
  throw new Error(
    "Remove the NEXT_PUBLIC_LIVEKIT key or secret. Only a token server ID or token address belongs here.",
  );
}

const nextConfig: NextConfig = {
  // Plain files only: no server, no API routes, no server actions.
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
