import type { Metadata, Viewport } from "next";
import "@fontsource-variable/atkinson-hyperlegible-next";
import "@fontsource-variable/atkinson-hyperlegible-mono";
import { SyncStarter } from "@/components/Account";
import { GlossaryProvider } from "@/components/Glossary";
import { SiteFooter } from "@/components/ui";
import "./globals.css";

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "Cruxle: learn to solve coding problems you haven't seen", template: "%s · Cruxle" },
  authors: [{ name: "Nora Moor", url: "https://github.com/devnmoor" }],
  creator: "Nora Moor",
  description:
    "Find out why you miss coding problems, and fix it in 20 minutes a day. Cruxle diagnoses each miss and builds your next session around it. Free daily puzzle, no sign-up.",
  openGraph: {
    title: "Cruxle",
    description: "Find out why you miss coding problems, and fix it in 20 minutes a day.",
    type: "website",
    images: [{ url: "/api/og", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#f3f5f7", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex flex-col">
        <GlossaryProvider>
          <div className="flex-1">{children}</div>
          <SiteFooter />
        </GlossaryProvider>
        <SyncStarter />
      </body>
    </html>
  );
}
