import { createFileRoute } from "@tanstack/react-router";
import "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";

export type WordItem = {
  word: string;
  hindi_meaning: string;
  english_pronunciation: string;
  hindi_pronunciation: string;
  example_sentence: string;
  example_hindi: string;
};

// 4:00 AM Indian Standard Time (IST) cutoff date calculator
function getEffectiveIstDate(): string {
  const now = new Date();
  // IST is UTC + 5h 30m
  const istOffsetMs = (5 * 60 + 30) * 60 * 1000;
  const istDate = new Date(now.getTime() + istOffsetMs);
  
  // If before 4:00 AM IST, count as previous day
  if (istDate.getUTCHours() < 4) {
    istDate.setUTCDate(istDate.getUTCDate() - 1);
  }
  return istDate.toISOString().slice(0, 10);
}

function getClassLevelPrompt(studentClass: string): string {
  const c = studentClass.trim().toLowerCase();
  if (c.includes("nur") || c.includes("lkg") || c.includes("ukg")) {
    return "Very basic, simple everyday kindergarten phonics words (e.g. Apple, Sun, Water, Smile, Star, Bird).";
  }
  if (c === "1" || c === "2" || c.includes("class 1") || c.includes("class 2")) {
    return "Beginner primary school words (e.g. Brave, Honest, Garden, Friend, Bright, Honest).";
  }
  if (c === "3" || c === "4" || c === "5" || ["3", "4", "5"].some((x) => c.includes(x))) {
    return "Elementary school vocabulary (e.g. Curious, Protect, Generous, Journey, Wonder, Ancient).";
  }
  return "Intermediate school vocabulary for Class 6-8 (e.g. Persevere, Diligent, Significant, Accomplish, Compassion, Tremendous).";
}

export const Route = createFileRoute("/api/public/daily-words")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const url = new URL(request.url);
        const studentClass = url.searchParams.get("class") || "8";
        const loginNumber = url.searchParams.get("login") || "";
        const history = url.searchParams.get("history") === "true";
        const targetDate = getEffectiveIstDate();

        if (history) {
          const { data } = await supabase
            .from("daily_vocabulary")
            .select("*")
            .eq("student_class", studentClass)
            .order("assigned_date", { ascending: false })
            .limit(15);
          return new Response(JSON.stringify({ history: data || [] }), {
            headers: { "Content-Type": "application/json" },
          });
        }

        // 1. Check if words already exist in database for today
        const { data: existing } = await supabase
          .from("daily_vocabulary")
          .select("*")
          .eq("student_class", studentClass)
          .eq("assigned_date", targetDate)
          .maybeSingle();

        let words: WordItem[] = [];
        if (existing?.words && Array.isArray(existing.words) && existing.words.length > 0) {
          words = existing.words as WordItem[];
        } else {
          // 2. Generate with Gemini AI
          const geminiKey = process.env.GEMINI_API_KEY || process.env.Gemini_API_Key_2;
          const lovableKey = process.env.LOVABLE_API_KEY;

          const levelGuide = getClassLevelPrompt(studentClass);
          const prompt = `You are a school vocabulary expert at Vertex Junior Academy.
Generate exactly 5 new English vocabulary words for school students of Class "${studentClass}".
Vocabulary Level Guide: ${levelGuide}

Return ONLY a valid JSON array of 5 objects with NO markdown formatting, no code blocks:
[
  {
    "word": "Curious",
    "hindi_meaning": "जिज्ञासु (जानने का इच्छुक)",
    "english_pronunciation": "KYOOR-ee-uhs",
    "hindi_pronunciation": "क्यूरियस",
    "example_sentence": "The curious boy opened the gift box.",
    "example_hindi": "जिज्ञासु लड़के ने उपहार का डिब्बा खोला।"
  }
]`;

          let generatedJson = "";
          if (geminiKey) {
            try {
              const res = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: { temperature: 0.7, maxOutputTokens: 1200 },
                  }),
                }
              );
              if (res.ok) {
                const data = await res.json();
                generatedJson = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
              }
            } catch (err) {
              console.error("Gemini call error:", err);
            }
          }

          if (!generatedJson && lovableKey) {
            try {
              const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
                method: "POST",
                headers: { Authorization: `Bearer ${lovableKey}`, "Content-Type": "application/json" },
                body: JSON.stringify({
                  model: "google/gemini-2.5-flash",
                  messages: [{ role: "user", content: prompt }],
                }),
              });
              if (res.ok) {
                const data = await res.json();
                generatedJson = data.choices?.[0]?.message?.content || "";
              }
            } catch (err) {
              console.error("Lovable gateway error:", err);
            }
          }

          // Parse JSON
          try {
            const clean = generatedJson.replace(/```json|```/g, "").trim();
            const parsed = JSON.parse(clean);
            if (Array.isArray(parsed) && parsed.length > 0) {
              words = parsed as WordItem[];
              // Cache in database
              await supabase.from("daily_vocabulary").insert({
                student_class: studentClass,
                assigned_date: targetDate,
                words: words as unknown as any,
              });
            }
          } catch (e) {
            console.error("Failed to parse AI output:", e, generatedJson);
          }
        }

        // 3. Load student's learned progress if login provided
        let learnedWords: string[] = [];
        if (loginNumber) {
          const { data: prog } = await supabase
            .from("student_word_progress")
            .select("learned_words")
            .eq("login_number", loginNumber)
            .eq("assigned_date", targetDate)
            .maybeSingle();
          if (prog?.learned_words && Array.isArray(prog.learned_words)) {
            learnedWords = prog.learned_words as string[];
          }
        }

        return new Response(
          JSON.stringify({
            date: targetDate,
            student_class: studentClass,
            words,
            learned_words: learnedWords,
          }),
          { headers: { "Content-Type": "application/json" } }
        );
      },

      POST: async ({ request }: { request: Request }) => {
        const body = await request.json();
        const { login_number, student_class, word, learned } = body;
        if (!login_number || !student_class || !word) {
          return new Response("Missing parameters", { status: 400 });
        }
        const targetDate = getEffectiveIstDate();

        const { data: existing } = await supabase
          .from("student_word_progress")
          .select("*")
          .eq("login_number", login_number)
          .eq("assigned_date", targetDate)
          .maybeSingle();

        let current: string[] = Array.isArray(existing?.learned_words) ? (existing.learned_words as string[]) : [];
        if (learned) {
          if (!current.includes(word)) current.push(word);
        } else {
          current = current.filter((w) => w !== word);
        }

        if (existing?.id) {
          await supabase
            .from("student_word_progress")
            .update({ learned_words: current as unknown as any, updated_at: new Date().toISOString() })
            .eq("id", existing.id);
        } else {
          await supabase.from("student_word_progress").insert({
            login_number,
            student_class,
            assigned_date: targetDate,
            learned_words: current as unknown as any,
          });
        }

        return new Response(JSON.stringify({ success: true, learned_words: current }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
