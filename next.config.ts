import type { NextConfig } from "next";

// GitHub Pages serves a project site under /<repository name>. The pipeline sets
// NEXT_PUBLIC_BASE_PATH; on a laptop it is empty and the app lives at /.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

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
