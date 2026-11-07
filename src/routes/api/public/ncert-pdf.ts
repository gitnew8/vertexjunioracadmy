import { createFileRoute } from "@tanstack/react-router";

// Streams NCERT chapter PDFs through our own site so the in-page viewer is not blocked.
// Only the NCERT PDF host is allowed, so this can't be used as an open proxy.
const ALLOWED_HOST = "ncertbookspdf.com";

export const Route = createFileRoute("/api/public/ncert-pdf")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const target = new URL(request.url).searchParams.get("url") || "";
        let parsed: URL;
        try {
          parsed = new URL(target);
        } catch {
          return new Response("Invalid url", { status: 400 });
        }
        if (parsed.protocol !== "https:" || parsed.hostname !== ALLOWED_HOST || !parsed.pathname.endsWith(".pdf")) {
          return new Response("Not allowed", { status: 403 });
        }
        const upstream = await fetch(parsed.toString(), {
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/122 Safari/537.36" },
        });
        if (!upstream.ok || !upstream.body) {
          return new Response("PDF unavailable", { status: 502 });
        }
        return new Response(upstream.body, {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": "inline",
            "Cache-Control": "public, max-age=86400",
          },
        });
      },
    },
  },
});
