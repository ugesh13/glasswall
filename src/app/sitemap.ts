import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";
const PATHS = ["", "/scoreboard", "/patterns", "/metrics", "/how-it-works", "/call", "/login", "/privacy", "/terms", "/grievance", "/accessibility", "/data-disclosure"];
export default function sitemap(): MetadataRoute.Sitemap {
  return PATHS.map((p) => ({ url: `${env().NEXT_PUBLIC_SITE_URL}${p}` }));
}
