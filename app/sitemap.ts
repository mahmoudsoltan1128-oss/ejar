import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { SEO_CATEGORIES } from "./lib/categories";

export const revalidate = 3600;

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = "https://www.ejar-eg.com";
  const now = new Date();

  const categoryPages: MetadataRoute.Sitemap = SEO_CATEGORIES.map((c) => ({
    url: `${base}/category/${c.key}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  let adPages: MetadataRoute.Sitemap = [];
  try {
    const { data } = await supabase
      .from("listings")
      .select("id, created_at, expires_at")
      .order("id", { ascending: false })
      .limit(5000);

    adPages = (data ?? [])
      .filter(
        (l: { expires_at: string | null }) =>
          !l.expires_at || new Date(l.expires_at).getTime() > Date.now()
      )
      .map((l: { id: number; created_at: string | null }) => ({
        url: `${base}/ad/${l.id}`,
        lastModified: l.created_at ? new Date(l.created_at) : now,
        changeFrequency: "weekly" as const,
        priority: 0.6,
      }));
  } catch {
    adPages = [];
  }

  return [
    { url: base, lastModified: now, changeFrequency: "daily", priority: 1 },
    ...categoryPages,
    ...adPages,
    { url: `${base}/legal`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];
}