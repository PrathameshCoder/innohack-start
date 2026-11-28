import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { Providers } from "@/components/providers";
import { ServiceWorker } from "@/components/service-worker";
import { Toaster } from "@/components/ui/sonner";

// Prompt, the typeface START uses (open licence). The files are built into the app,
// so nothing is loaded from another server.
const prompt = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource/prompt/files/prompt-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/prompt/files/prompt-latin-500-normal.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/prompt/files/prompt-latin-600-normal.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/prompt/files/prompt-latin-700-normal.woff2",
      weight: "700",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/prompt/files/prompt-latin-800-normal.woff2",
      weight: "800",
      style: "normal",
    },
  ],
  variable: "--font-prompt",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "START Hub", template: "%s · START Hub" },
  description: "Demo-only community hub prototype.",
  // A prototype should not show up in search results.
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "START Hub" },
};

export const viewport: Viewport = {
  themeColor: "#05050b",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The theme class is set before the page is drawn, so React must not complain about it.
    <html lang="en" className={prompt.variable} suppressHydrationWarning>
      <body>
        <Providers>
          <AppShell>{children}</AppShell>
          {/* At the bottom, so a message never covers the menu button. */}
          <Toaster position="bottom-center" />
        </Providers>
        <ServiceWorker />
      </body>
    </html>
  );
}
