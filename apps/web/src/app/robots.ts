import type { MetadataRoute } from "next";
import { isProduction, siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  if (!isProduction) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Signed-in tools, auth plumbing, and internal search results aren't pages worth ranking.
      disallow: ["/api/", "/auth/", "/settings/", "/studio", "/admin", "/following", "/notifications", "/dev/", "/search", "/ingest/"],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
