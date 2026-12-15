import { createFileRoute } from "@tanstack/react-router";
import "@tanstack/react-start";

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

function getClassLevelGuidance(studentClass: string): string {
  const c = studentClass.trim().toLowerCase();
  if (c.includes("nur") || c.includes("lkg") || c.includes("ukg")) {
    return "Very basic kindergarten phonics & sight words (simple everyday objects, colors, animals, feelings, family). Age 3-5.";
  }
  if (c === "1" || c === "2" || c.includes("class 1") || c.includes("class 2")) {
    return "Primary school foundation vocabulary: descriptive adjectives, common action verbs, classroom & nature nouns. Age 6-7.";
  }
  if (c === "3" || c === "4" || c === "5" || ["3", "4", "5"].some((x) => c.includes(x))) {
    return "Upper primary school vocabulary: expressive verbs, curiosity, virtues, science & environment, simple idioms. Age 8-10.";
  }
  if (c === "6" || c === "7" || c === "8" || ["6", "7", "8"].some((x) => c.includes(x))) {
    return "Middle school academic and conversational vocabulary: character traits, analytical verbs, thought-provoking adjectives, textbook concepts. Age 11-14.";
  }
  return "High school vocabulary: sophisticated communication, formal writing, analytical and critical thinking terms. Age 14+.";
}

export const Route = createFileRoute("/api/public/daily-words")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const url = new URL(request.url);
        const studentClass = url.searchParams.get("class") || "8";
        const loginNumber = url.searchParams.get("login") || "";
        const history = url.searchParams.get("history") === "true";
        const sundayQuiz = url.searchParams.get("sunday_quiz") === "true";
        const targetDate = getEffectiveIstDate();

        // Load admin client for secure backend database operations
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // 1. History mode: fetch past assigned words
        if (history) {
          const { data } = await supabaseAdmin
            .from("daily_vocabulary")
            .select("*")
            .eq("student_class", studentClass)
            .order("assigned_date", { ascending: false })
            .limit(20);

          return new Response(JSON.stringify({ history: data || [] }), {
            headers: { "Content-Type": "application/json" },
          });
        }

        // 1.1 Sunday Quiz mode: generate 10-question MCQ quiz from past 6 days' words
        if (sundayQuiz) {
          const { data: rows } = await supabaseAdmin
            .from("daily_vocabulary")
            .select("assigned_date, words")
            .eq("student_class", studentClass)
            .order("assigned_date", { ascending: false })
            .limit(6);

          const allWords: WordItem[] = [];
          if (rows) {
            for (const r of rows) {
              if (Array.isArray(r.words)) {
                for (const w of r.words) {
                  if (w && typeof w === "object" && (w as any).word && (w as any).hindi_meaning) {
                    allWords.push(w as WordItem);
                  }
                }
              }
            }
          }

          // Deduplicate by word
          const uniqueWordsMap = new Map<string, WordItem>();
          for (const w of allWords) {
            uniqueWordsMap.set(w.word.toLowerCase().trim(), w);
          }
          const uniqueWords = Array.from(uniqueWordsMap.values());
          const shuffled = [...uniqueWords].sort(() => Math.random() - 0.5);
          const selected = shuffled.slice(0, Math.min(10, shuffled.length));

          const allMeanings = Array.from(new Set(uniqueWords.map((w) => w.hindi_meaning)));
          const fallbacks = [
            "परिश्रमी (Hardworking)",
            "महत्वपूर्ण (Important)",
            "साहसी (Brave)",
            "उत्कृष्ट (Excellent)",
            "जिज्ञासु (Curious)",
          ];

          const questions = selected.map((item, qIndex) => {
            const correct = item.hindi_meaning;
            const otherMeanings = allMeanings.filter((m) => m !== correct).sort(() => Math.random() - 0.5);
            const distractors = otherMeanings.slice(0, 3);
            for (const fb of fallbacks) {
              if (distractors.length < 3 && fb !== correct && !distractors.includes(fb)) {
                distractors.push(fb);
              }
            }
            const options = [correct, ...distractors.slice(0, 3)].sort(() => Math.random() - 0.5);

            return {
              id: qIndex + 1,
              word: item.word,
              correct_meaning: correct,
              options,
              hindi_pronunciation: item.hindi_pronunciation,
              english_pronunciation: item.english_pronunciation,
              example_sentence: item.example_sentence,
            };
          });

          return new Response(JSON.stringify({ questions, total_words_found: uniqueWords.length }), {
            headers: { "Content-Type": "application/json" },
          });
        }

        // 2. Check if words already generated & cached for today
        const { data: existing } = await supabaseAdmin
          .from("daily_vocabulary")
          .select("*")
          .eq("student_class", studentClass)
          .eq("assigned_date", targetDate)
          .maybeSingle();

        let words: WordItem[] = [];

        if (existing?.words && Array.isArray(existing.words) && existing.words.length > 0) {
          words = existing.words as WordItem[];
        } else {
          // 3. Fetch past assigned words to prevent repetitions
          const { data: pastRows } = await supabaseAdmin
            .from("daily_vocabulary")
            .select("words")
            .eq("student_class", studentClass)
            .order("assigned_date", { ascending: false })
            .limit(45);

          const pastWordsSet = new Set<string>();
          if (pastRows) {
            for (const row of pastRows) {
              if (Array.isArray(row.words)) {
                for (const item of row.words) {
                  if (item && typeof item === "object" && (item as any).word) {
                    pastWordsSet.add(String((item as any).word).trim().toLowerCase());
                  }
                }
              }
            }
          }
          const pastWordsList = Array.from(pastWordsSet).slice(0, 80);

          // 4. Generate 5 unique words via Gemini / Lovable AI
          const geminiKey = process.env.GEMINI_API_KEY || process.env.Gemini_API_Key_2;
          const lovableKey = process.env.LOVABLE_API_KEY;

          const levelGuidance = getClassLevelGuidance(studentClass);
          const dayName = new Date().toLocaleDateString("en-US", { weekday: "long" });

          const prompt = `You are a curriculum and vocabulary expert at Vertex Junior Academy.
Today is ${dayName}, ${targetDate}.
Task: Generate exactly 5 FRESH, INSPIRING English vocabulary words for school students of Class "${studentClass}".

Pedagogical Level:
${levelGuidance}

STRICT EXCLUSION RULE:
${
  pastWordsList.length > 0
    ? `Do NOT use any of these recently taught words (case-insensitive): [${pastWordsList.join(", ")}].`
    : "Pick fresh, practical words that school students can use in writing, reading, and conversation."
}

Requirements:
- Pick diverse, meaningful words with educational value.
- Accurate Hindi meaning with brief context/synonym in brackets.
- Phonetic English pronunciation guide (e.g. RES-kyoo).
- Natural Hindi pronunciation written in Devanagari script (e.g. रेस्क्यू).
- A natural, school-appropriate example sentence.
- Accurate Hindi translation of the sentence.

Return ONLY a valid JSON array of 5 objects (NO markdown blocks, NO backticks, NO extra text):
[
  {
    "word": "<Word>",
    "hindi_meaning": "<अर्थ>",
    "english_pronunciation": "<PRONUNCIATION>",
    "hindi_pronunciation": "<उच्चारण>",
    "example_sentence": "<Sentence>",
    "example_hindi": "<हिंदी अनुवाद>"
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
                    generationConfig: { temperature: 0.85, maxOutputTokens: 1400 },
                  }),
                }
              );
              if (res.ok) {
                const data = await res.json();
                generatedJson = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
              }
            } catch (err) {
              console.error("Gemini API error:", err);
            }
          }

          if (!generatedJson && lovableKey) {
            try {
              const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${lovableKey}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  model: "google/gemini-2.5-flash",
                  messages: [{ role: "user", content: prompt }],
                  temperature: 0.85,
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

          // Parse and validate JSON
          try {
            const clean = generatedJson
              .replace(/```(?:json)?/gi, "")
              .replace(/```/g, "")
              .trim();
            const parsed = JSON.parse(clean);
            if (Array.isArray(parsed) && parsed.length > 0) {
              words = parsed as WordItem[];

              // Cache today's words in database
              await supabaseAdmin.from("daily_vocabulary").insert({
                student_class: studentClass,
                assigned_date: targetDate,
                words: words as unknown as any,
              });
            }
          } catch (e) {
            console.error("Failed to parse daily words output:", e, generatedJson);
          }
        }

        // 5. Load student's learned words progress for today
        let learnedWords: string[] = [];
        if (loginNumber) {
          const { data: prog } = await supabaseAdmin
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
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Load existing progress for today
        const { data: existing } = await supabaseAdmin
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
          await supabaseAdmin
            .from("student_word_progress")
            .update({ learned_words: current, updated_at: new Date().toISOString() })
            .eq("id", existing.id);
        } else {
          await supabaseAdmin.from("student_word_progress").insert({
            login_number,
            student_class,
            assigned_date: targetDate,
            learned_words: current,
          });
        }

        return new Response(JSON.stringify({ success: true, learned_words: current }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
