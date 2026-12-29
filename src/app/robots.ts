import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/citizen", "/officer", "/admin", "/case/"] }, sitemap: `${env().NEXT_PUBLIC_SITE_URL}/sitemap.xml` };
}
