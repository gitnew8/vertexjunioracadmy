import { createFileRoute } from "@tanstack/react-router";
import "@tanstack/react-start";

type Body = { image?: string; language?: "en" | "hi" };

export const Route = createFileRoute("/api/public/reading-ocr")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const key = process.env.LOVABLE_API_KEY;
        if (!key) return Response.json({ error: "AI OCR is not configured: LOVABLE_API_KEY is missing on the server." }, { status: 500 });

        let body: Body;
        try { body = (await request.json()) as Body; }
        catch { return Response.json({ error: "Invalid request body." }, { status: 400 }); }

        const image = String(body.image || "");
        const match = image.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
        if (!match) return Response.json({ error: "Please upload a JPG, PNG, WEBP, or GIF photo." }, { status: 400 });
        if (match[2].length > 16_800_000) return Response.json({ error: "Image is too large. Please use a photo under 12 MB." }, { status: 413 });

        const language = body.language === "hi" ? "Hindi" : "English";
        try {
          const upstream = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              model: "google/gemini-2.5-flash",
              temperature: 0,
              messages: [
                {
                  role: "system",
                  content: `You are a careful OCR engine for a school child's textbook page. Extract the visible printed text from the supplied image in ${language}. Preserve the original words, spelling, punctuation, line order and paragraph breaks as faithfully as possible. Do not summarize, translate, explain, correct, or invent text. Ignore page numbers, headers/footers only if they are clearly not part of the reading passage. If a word is unreadable, write [unclear] in its place. Return only the extracted text, with no preamble or markdown fences.`
                },
                {
                  role: "user",
                  content: [
                    { type: "text", text: `Extract the printed reading passage from this textbook photo. The requested language is ${language}. Keep the original script.` },
                    { type: "image_url", image_url: { url: image } }
                  ]
                }
              ]
            })
          });
          if (!upstream.ok) {
            const detail = (await upstream.text()).slice(0, 1200);
            return Response.json({ error: `AI OCR provider returned ${upstream.status}: ${detail}` }, { status: upstream.status });
          }
          const data = await upstream.json() as { choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }> };
          const raw = data.choices?.[0]?.message?.content;
          const text = (typeof raw === "string" ? raw : Array.isArray(raw) ? raw.map((part) => part.text || "").join("\n") : "").trim();
          if (text.length < 8) return Response.json({ error: "AI could not read enough text. Try a sharper photo with better lighting." }, { status: 422 });
          return Response.json({ text });
        } catch (error) {
          return Response.json({ error: error instanceof Error ? error.message : "AI OCR request failed." }, { status: 502 });
        }
      }
    }
  }
});
