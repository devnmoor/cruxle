import type { Metadata, Viewport } from "next";
import "@fontsource-variable/atkinson-hyperlegible-next";
import "@fontsource-variable/atkinson-hyperlegible-mono";
import "./globals.css";

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "Cruxle: find the crux of any coding problem", template: "%s · Cruxle" },
  description:
    "A 20-minute daily coach for coding interviews. Learn to read a problem you've never seen and spot what it's really asking. Free daily puzzle, no sign-up.",
  openGraph: {
    title: "Cruxle",
    description: "Every coding problem has one detail that gives it away. Train yourself to find it.",
    type: "website",
    images: [{ url: "/api/og", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#f3f5f7", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
