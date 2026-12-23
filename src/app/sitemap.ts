import type { MetadataRoute } from "next";
import { GUIDES } from "@/lib/guides";

const BASE = "https://gritgrove.fr";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: BASE },
    { url: `${BASE}/paris` },
    { url: `${BASE}/faq` },
    { url: `${BASE}/guides` },
    ...GUIDES.map((g) => ({ url: `${BASE}${g.href}`, lastModified: g.updated })),
  ];
}
