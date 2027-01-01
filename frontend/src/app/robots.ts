import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/cart", "/checkout", "/account"],
      },
    ],
    sitemap: "https://houseofmidhuna.com/sitemap.xml",
    host: "https://houseofmidhuna.com",
  };
}
