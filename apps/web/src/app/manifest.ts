import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SideQuest",
    short_name: "SideQuest",
    description:
      "Post or accept everyday favors, game duos, 15-minute tasks, and skill swaps with trusted peer protection.",
    start_url: "/",
    display: "standalone",
    background_color: "#131525",
    theme_color: "#131525",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
