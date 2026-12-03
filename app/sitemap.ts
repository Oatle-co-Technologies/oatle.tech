import { caseStudyPath, portfolioProjects } from "@/lib/portfolio";
import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: "https://oatle-technologies.co.za",
      lastModified: new Date(),
    },
    { url: "https://oatle-technologies.co.za/brand-assets" },
    ...portfolioProjects.map(({ slug }) => ({
      url: `https://oatle-technologies.co.za${caseStudyPath(slug)}`,
    })),
  ];
}