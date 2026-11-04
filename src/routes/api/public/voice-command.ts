import { createFileRoute } from "@tanstack/react-router";
import "@tanstack/react-start";

type Body = {
  transcript: string;
  catalogue?: string;
};

const SYSTEM = `You convert an Indian school teacher's spoken command (Hindi, English or Hinglish) into a strict JSON action for a school app.

Allowed actions:
- "create_test": teacher wants a test / question paper / quiz generated.
- "navigate": teacher wants to open a page.
- "unknown": anything else.

Return ONLY valid JSON of this exact shape:
{
  "action": "create_test" | "navigate" | "unknown",
  "student_class": "LKG" | "UKG" | "Class 1" | "Class 2" | "Class 3" | "Class 4" | "Class 5" | "Class 6" | "Class 7" | "Class 8" | "Class 9" | "Class 10" | null,
  "subject": "Maths" | "Science" | "English" | "Hindi" | "EVS" | "SST" | "GK" | "Computer" | null,
  "chapter": string | null,
  "topic": string | null,
  "count": number | null,
  "difficulty": "easy" | "medium" | "hard" | null,
  "language": "en" | "hi" | "bilingual" | null,
  "time_limit_min": number | null,
  "scheduled_time_str": string | null,
  "page": "dashboard" | "tests" | "students" | "fees" | "materials" | "reading" | "live" | "reports" | "rewards" | null,
  "say": "one short friendly Hinglish confirmation sentence"
}

Special rules:
1. If the teacher specifies a time (like "5 pm", "5 baje", "shaam 5 baje", "kal subah 10 baje"), put the 24-hr time in "scheduled_time_str" (e.g. "17:00").
2. Default count is 10 unless teacher specifies (e.g. "50 mcq" -> count: 50).
3. If teacher says "noun" or "sangya", put it in topic or chapter.
4. Pick chapter name from catalogue if provided and close to what teacher said.
No prose. No markdown fences. Only valid JSON.`;

function getScheduledIso(timeStr: string | null | undefined): string | null {
  if (!timeStr) return null;
  try {
    const parts = timeStr.trim().split(":");
    const hours = parseInt(parts[0], 10);
    const mins = parseInt(parts[1] || "0", 10);
    if (isNaN(hours)) return null;

    // Build today's date in IST (+05:30)
    const now = new Date();
    // Offset for IST
    const istOffset = 5.5 * 60 * 60 * 1000;
    const istNow = new Date(now.getTime() + (now.getTimezoneOffset() * 60 * 1000) + istOffset);
    const y = istNow.getFullYear();
    const m = String(istNow.getMonth() + 1).padStart(2, "0");
    const d = String(istNow.getDate()).padStart(2, "0");
    const hh = String(hours).padStart(2, "0");
    const mm = String(mins).padStart(2, "0");

    return `${y}-${m}-${d}T${hh}:${mm}:00+05:30`;
  } catch {
    return null;
  }
}

export const Route = createFileRoute("/api/public/voice-command")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const geminiKey = process.env.GEMINI_API_KEY || process.env.Gemini_API_Key_2;
        const lovableKey = process.env.LOVABLE_API_KEY;

        if (!geminiKey && !lovableKey) {
          return new Response(JSON.stringify({ error: "AI not configured (GEMINI_API_KEY missing)" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }

        const body = (await request.json()) as Body;
        const transcript = (body?.transcript || "").trim();
        if (!transcript) {
          return new Response(JSON.stringify({ error: "Empty transcript" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }

        const userText = `Teacher said: """${transcript}"""

Chapter catalogue (use these exact chapter names when relevant):
${body.catalogue || "(not provided)"}`;

        let text = "";

        // 1. Primary: Google Gemini (Free via GEMINI_API_KEY)
        if (geminiKey) {
          try {
            const geminiRes = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  systemInstruction: { parts: [{ text: SYSTEM }] },
                  contents: [{ role: "user", parts: [{ text: userText }] }],
                  generationConfig: { responseMimeType: "application/json" },
                }),
              },
            );

            if (geminiRes.ok) {
              const data = await geminiRes.json();
              text = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
            }
          } catch (e) {
            console.error("Gemini voice command call failed:", e);
          }
        }

        // 2. Fallback: Lovable Gateway
        if (!text && lovableKey) {
          const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${lovableKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "google/gemini-2.5-flash",
              messages: [
                { role: "system", content: SYSTEM },
                { role: "user", content: userText },
              ],
              response_format: { type: "json_object" },
            }),
          });

          if (resp.ok) {
            const data = await resp.json();
            text = data?.choices?.[0]?.message?.content ?? "";
          }
        }

        let parsed: Record<string, any> = { action: "unknown" };
        try {
          parsed = JSON.parse(text);
        } catch {
          const m = text.match(/\{[\s\S]*\}/);
          if (m) {
            try { parsed = JSON.parse(m[0]); } catch {}
          }
        }

        // Parse scheduled time to ISO if present
        const scheduled_publish_at = getScheduledIso(parsed.scheduled_time_str);

        return new Response(
          JSON.stringify({
            ...parsed,
            scheduled_publish_at,
            transcript,
          }),
          { headers: { "Content-Type": "application/json" } }
        );
      },
    },
  },
});
