import type { MetadataRoute } from "next";

const BASE = "https://houseofmidhuna.com";
const API_ORIGIN = process.env.NEXT_PUBLIC_API_ORIGIN || "https://house-of-miduna-website.onrender.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages: MetadataRoute.Sitemap = [
    { url: `${BASE}/`, lastModified: new Date(), changeFrequency: "daily", priority: 1.0 },
    { url: `${BASE}/shop`, lastModified: new Date(), changeFrequency: "daily", priority: 0.9 },
    { url: `${BASE}/support`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE}/track-order`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.5 },
    { url: `${BASE}/policies/privacy-policy`, lastModified: new Date(), changeFrequency: "yearly", priority: 0.3 },
    { url: `${BASE}/policies/terms-and-conditions`, lastModified: new Date(), changeFrequency: "yearly", priority: 0.3 },
    { url: `${BASE}/policies/shipping-policy`, lastModified: new Date(), changeFrequency: "yearly", priority: 0.3 },
    { url: `${BASE}/policies/return-exchange-refund-policy`, lastModified: new Date(), changeFrequency: "yearly", priority: 0.3 },
    { url: `${BASE}/policies/cancellation-policy`, lastModified: new Date(), changeFrequency: "yearly", priority: 0.3 },
  ];

  try {
    const res = await fetch(`${API_ORIGIN}/api/products`, { next: { revalidate: 3600 } });
    if (res.ok) {
      const data = await res.json();
      const productPages: MetadataRoute.Sitemap = (data.products || []).map((p: any) => ({
        url: `${BASE}/product/${p.slug}`,
        lastModified: new Date(),
        changeFrequency: "weekly" as const,
        priority: 0.8,
      }));
      return [...staticPages, ...productPages];
    }
  } catch {
    // Fallback to static routes if backend is sleeping during build
  }

  return staticPages;
}
