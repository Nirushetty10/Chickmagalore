import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

/** Private areas are kept out of search results. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/provider", "/my-", "/profile", "/login", "/register", "/forgot-password", "/reset-password", "/verify-email"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
