import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://printflow.in").replace(/\/$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/privacy", "/terms", "/refund", "/contact", "/about", "/setup-guide"],
        disallow: ["/dashboard", "/api/", "/setup-payment/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
