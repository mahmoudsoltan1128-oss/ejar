import type { MetadataRoute } from "next";
import { SEO_CATEGORIES } from "./lib/categories";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://www.ejar-eg.com";
  const now = new Date();

  const categoryPages: MetadataRoute.Sitemap = SEO_CATEGORIES.map((c) => ({
    url: `${base}/category/${c.key}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [
    { url: base, lastModified: now, changeFrequency: "daily", priority: 1 },
    ...categoryPages,
    { url: `${base}/legal`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];
}