import { createFileRoute } from "@tanstack/react-router";
import "@tanstack/react-start";

type QType = "MCQ" | "TrueFalse" | "OneWord" | "Short";

type GenInput = {
  student_class: string;
  subject: string;
  chapter?: string;
  count: number;
  types: QType[];
  difficulty: "easy" | "medium" | "hard";
  language: "en" | "hi" | "bilingual";
  prompt?: string;
};

const LANG_LABEL: Record<string, string> = {
  en: "English",
  hi: "Hindi",
  bilingual: "Bilingual (Hindi + English)",
};

export const Route = createFileRoute("/api/public/generate-questions")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const geminiKey = process.env.GEMINI_API_KEY || process.env.Gemini_API_Key_2;
        const lovableKey = process.env.LOVABLE_API_KEY;

        if (!geminiKey && !lovableKey) {
          return new Response("AI API Key not configured (GEMINI_API_KEY missing)", { status: 500 });
        }

        const body = (await request.json()) as GenInput;
        if (!body || !body.subject || !body.student_class || !body.count || !body.types?.length) {
          return new Response("Invalid input", { status: 400 });
        }

        const sys = `You are an expert Indian school exam paper setter. Generate high-quality, syllabus-aligned, age-appropriate exam questions following CBSE/State board pattern. Respond ONLY with valid JSON.`;

        const promptBlock = body.prompt?.trim()
          ? `\n\nTEACHER'S CUSTOM INSTRUCTIONS:\n"""\n${body.prompt.trim()}\n"""\n`
          : "";

        const user = `Create ${body.count} exam questions for:
- Class: ${body.student_class}
- Subject: ${body.subject}
- Chapter/Topic: ${body.chapter || "General"}
- Question types: ${body.types.join(", ")}
- Difficulty: ${body.difficulty}
- Language: ${LANG_LABEL[body.language]}${promptBlock}

For MCQ, give exactly 4 options ("A. ...", "B. ...", "C. ...", "D. ...") and the correct option letter (A/B/C/D) as correct_answer.

Return ONLY this JSON shape:
{
  "questions": [
    {
      "section": "MCQ",
      "question": "string",
      "options": ["A. ...","B. ...","C. ...","D. ..."],
      "correct_answer": "string",
      "marks": 1,
      "difficulty": "easy"
    }
  ]
}
No markdown formatting. Only valid JSON.`;

        // 1. Google Gemini (100% Free via GEMINI_API_KEY)
        if (geminiKey) {
          try {
            let geminiRes: Response | null = null;
            for (const m of ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.5-flash"]) {
              geminiRes = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${geminiKey}`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    systemInstruction: { parts: [{ text: sys }] },
                    contents: [{ role: "user", parts: [{ text: user }] }],
                    generationConfig: { responseMimeType: "application/json" },
                  }),
                },
              );
              if (geminiRes.ok) break;
              console.error("Gemini error", m, geminiRes.status);
            }

            if (geminiRes && geminiRes.ok) {
              const data = await geminiRes.json();
              const content = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
              let parsed = { questions: [] };
              try {
                parsed = JSON.parse(content);
              } catch {
                const m = content.match(/\{[\s\S]*\}/);
                if (m) parsed = JSON.parse(m[0]);
              }
              if (parsed.questions && parsed.questions.length > 0) {
                return Response.json(parsed);
              }
            }
          } catch (e) {
            console.error("Gemini call failed, checking fallback:", e);
          }
        }

        // 2. Fallback to Lovable Gateway
        if (lovableKey) {
          const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${lovableKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "google/gemini-2.5-flash",
              messages: [
                { role: "system", content: sys },
                { role: "user", content: user },
              ],
              response_format: { type: "json_object" },
            }),
          });

          if (resp.ok) {
            const data = await resp.json();
            const content = data?.choices?.[0]?.message?.content ?? "{}";
            let parsed = { questions: [] };
            try {
              parsed = JSON.parse(content);
            } catch {
              const m = content.match(/\{[\s\S]*\}/);
              if (m) parsed = JSON.parse(m[0]);
            }
            return Response.json(parsed);
          }
        }

        return new Response("AI generation failed", { status: 500 });
      },
    },
  },
});
