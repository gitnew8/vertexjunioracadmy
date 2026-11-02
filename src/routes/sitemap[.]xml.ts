import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { site } from "@/content/site";
import subjectIndex from "@/data/ncert-subject-index.json";
import chapterPaths from "@/data/ncert-chapter-sitemap.json";

interface SitemapEntry {
  path: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        // Only include public, canonical pages. Student/admin/report pages are private
        // or user-specific and must never be advertised as indexable content.
        const entries: SitemapEntry[] = [
          { path: "/", changefreq: "weekly", priority: "1.0" },
          { path: "/books", changefreq: "weekly", priority: "0.9" },
          ...subjectIndex.map((item) => ({
            path: `/books/class/${item.class}`,
            changefreq: "weekly" as const,
            priority: "0.75",
          })),
          ...subjectIndex.flatMap((item) => item.subjects.map((subject) => ({
            path: `/books/class/${item.class}/${subject.slug}`,
            changefreq: "monthly" as const,
            priority: "0.65",
          }))),
          ...chapterPaths.map((path) => ({
            path,
            changefreq: "monthly" as const,
            priority: "0.55",
          })),
        ];

        const urls = entries.map((entry) =>
          [
            "  <url>",
            `    <loc>${site.domain}${entry.path}</loc>`,
            entry.changefreq ? `    <changefreq>${entry.changefreq}</changefreq>` : null,
            entry.priority ? `    <priority>${entry.priority}</priority>` : null,
            "  </url>",
          ]
            .filter(Boolean)
            .join("\n"),
        );

        const xml = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...urls,
          "</urlset>",
        ].join("\n");

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
