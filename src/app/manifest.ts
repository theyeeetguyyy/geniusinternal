import type { MetadataRoute } from "next";

/** Installable on phones (Add to Home screen): callers use it like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Genius OS · Genius Solar",
    short_name: "Genius OS",
    description: "Genius Solar Services internal workspace",
    start_url: "/",
    display: "standalone",
    background_color: "#f8f9fb",
    theme_color: "#13254a",
    orientation: "portrait",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Call queue", url: "/queue" },
      { name: "New lead", url: "/leads?new=1" },
      { name: "Follow-ups", url: "/tasks" },
    ],
  };
}
