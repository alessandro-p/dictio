import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "dictio",
    short_name: "dictio",
    start_url: "/",
    display: "standalone",
    // The light theme's --primary and --background: a manifest has one value
    // for both themes, and can't read theme tokens.
    theme_color: "#8048eb",
    background_color: "#fbf9fe",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
