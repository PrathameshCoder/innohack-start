import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { Providers } from "@/components/providers";
import { ServiceWorker } from "@/components/service-worker";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: { default: "START Hub", template: "%s · START Hub" },
  description: "Demo-only community hub prototype.",
  // A prototype should not show up in search results.
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "START Hub" },
};

export const viewport: Viewport = {
  themeColor: "#1f5190",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The theme class is set before the page is drawn, so React must not complain about it.
    <html lang="en" suppressHydrationWarning>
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
