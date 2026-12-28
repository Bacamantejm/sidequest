import type { MetadataRoute } from "next";

const BASE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://sidequest-ten-khaki.vercel.app").replace(
  /\/$/,
  "",
);

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/leaderboard", "/rewards", "/faq", "/terms", "/privacy"],
        disallow: ["/admin", "/api/", "/moderation", "/wallet", "/profile", "/support"],
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
