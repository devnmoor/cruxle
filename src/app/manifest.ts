import type { MetadataRoute } from "next";

/** Installable on phones: the Daily Crux and warm-ups work well as a home-screen app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cruxle",
    short_name: "Cruxle",
    description: "A 20-minute daily coach for coding interviews, and a free 2-minute daily puzzle.",
    start_url: "/today",
    display: "standalone",
    background_color: "#f3f5f7",
    theme_color: "#f3f5f7",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Daily Crux", url: "/daily" },
      { name: "Today's session", url: "/session" },
    ],
  };
}
