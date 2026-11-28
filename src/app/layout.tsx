import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { ServiceWorker } from "@/components/service-worker";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: { default: "START Hub", template: "%s · START Hub" },
  description: "Demo-only community hub prototype with made-up sample data.",
  // A prototype with sample data should not show up in search results.
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "START Hub" },
};

export const viewport: Viewport = {
  themeColor: "#1f5190",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
        <Toaster position="top-center" />
        <ServiceWorker />
      </body>
    </html>
  );
}
