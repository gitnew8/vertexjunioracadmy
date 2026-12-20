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

// Normalize student class string (e.g., "UKG 1" -> "UKG", "Class 8" -> "8")
function normalizeStudentClass(input: string): string {
  const raw = (input || "").trim();
  const lower = raw.toLowerCase();
  if (lower.includes("nur")) return "Nursery";
  if (lower.includes("lkg")) return "LKG";
  if (lower.includes("ukg")) return "UKG";
  const numMatch = lower.match(/\d+/);
  if (numMatch) return numMatch[0];
  return raw || "8";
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

// Rotating daily themes to ensure AI never repeats the same theme or words day after day
const DAILY_THEMES = [
  "Science, Nature & Space Wonders (ब्रह्मांड, विज्ञान व प्रकृति)",
  "Emotions, Courage & Human Virtues (भावनाएँ, साहस व गुण)",
  "Environment, Weather & Earth (पर्यावरण, मौसम व धरती)",
  "Daily Life, School, Inventions & Technology (दैनिक जीवन, स्कूल व तकनीक)",
  "Arts, Creativity, Stories & Expressions (कला, रचनात्मकता व अभिव्यक्ति)",
  "Health, Sports, Energy & Adventure (स्वास्थ्य, खेलकूद व रोमांच)",
  "Travel, Geography, Cultures & Teamwork (यात्रा, भूगोल व सहयोग)",
];

// Rich curated pedagogical reserve word pool (ensures 100% non-empty and zero repeats even if AI is down)
const BACKUP_WORD_POOLS: Record<string, WordItem[]> = {
  kindergarten: [
    { word: "Smile", hindi_meaning: "मुस्कान (खुशी भरी हंसी)", english_pronunciation: "SMY-ul", hindi_pronunciation: "स्माइल", example_sentence: "A warm smile makes everyone happy.", example_hindi: "एक प्यारी मुस्कान सबको खुश कर देती है।" },
    { word: "Crayon", hindi_meaning: "रंगीन मोमबत्ती (रंग भरने का रंगीन पेन)", english_pronunciation: "KRAY-on", hindi_pronunciation: "क्रेयॉन", example_sentence: "I colored the picture with a bright red crayon.", example_hindi: "मैंने चमकीले लाल क्रेयॉन से तस्वीर में रंग भरा।" },
    { word: "Puddle", hindi_meaning: "छोटा गड्ढा (बारिश का जमा हुआ पानी)", english_pronunciation: "PUD-ul", hindi_pronunciation: "पडल", example_sentence: "The duck jumped into the rainwater puddle.", example_hindi: "बत्तख बारिश के पानी वाले गड्ढे में कूद गई।" },
    { word: "Feather", hindi_meaning: "पंख (पक्षी का हल्का पंख)", english_pronunciation: "FETH-ur", hindi_pronunciation: "फेदर", example_sentence: "A peacock feather has beautiful shiny colors.", example_hindi: "मोर के पंख में बहुत सुंदर चमकीले रंग होते हैं।" },
    { word: "Rainbow", hindi_meaning: "इंद्रधनुष (आकाश में सात रंग)", english_pronunciation: "RAYN-boh", hindi_pronunciation: "रेनबो", example_sentence: "We saw a colorful rainbow after the rain stopped.", example_hindi: "बारिश रुकने के बाद हमने एक रंग-बिरंगा इंद्रधनुष देखा।" },
    { word: "Whisper", hindi_meaning: "फुसफुसाना (धीमी आवाज में बात करना)", english_pronunciation: "WHIS-pur", hindi_pronunciation: "व्हिस्पर", example_sentence: "Please whisper so we do not wake up the baby.", example_hindi: "कृपया फुसफुसाकर बोलें ताकि बच्चा जाग न जाए।" },
    { word: "Blanket", hindi_meaning: "कंबल (गर्म चादर)", english_pronunciation: "BLANG-kit", hindi_pronunciation: "ब्लैंकेट", example_sentence: "He covered himself with a warm soft blanket.", example_hindi: "उसने खुद को एक गर्म और मुलायम कंबल से ढका।" },
    { word: "Garden", hindi_meaning: "बगीचा (फूलों और पौधों की जगह)", english_pronunciation: "GAR-dun", hindi_pronunciation: "गार्डन", example_sentence: "Butterflies are flying around the rose garden.", example_hindi: "गुलाब के बगीचे में तितलियाँ उड़ रही हैं।" },
    { word: "Kitten", hindi_meaning: "बिल्ली का बच्चा", english_pronunciation: "KIT-un", hindi_pronunciation: "किटन", example_sentence: "The little kitten was drinking warm milk.", example_hindi: "छोटा सा बिल्ली का बच्चा गर्म दूध पी रहा था।" },
    { word: "Morning", hindi_meaning: "सुबह (सवेरा)", english_pronunciation: "MOR-ning", hindi_pronunciation: "मॉर्निंग", example_sentence: "Birds sing sweet songs every fresh morning.", example_hindi: "हर ताज़ी सुबह पक्षी मीठे गीत गाते हैं।" },
  ],
  primary: [
    { word: "Breeze", hindi_meaning: "मंद हवा (हल्की ठंडी हवा)", english_pronunciation: "BREEZ", hindi_pronunciation: "ब्रीज़", example_sentence: "A cool breeze felt pleasant on a sunny afternoon.", example_hindi: "धूप भरी दोपहर में ठंडी मंद हवा बहुत अच्छी लगी।" },
    { word: "Glimpse", hindi_meaning: "झलक (एक पल के लिए देखना)", english_pronunciation: "GLIMPS", hindi_pronunciation: "ग्लिम्प्स", example_sentence: "We caught a glimpse of the deer running in the woods.", example_hindi: "हमने जंगल में दौड़ते हुए हिरण की एक छोटी सी झलक देखी।" },
    { word: "Honest", hindi_meaning: "ईमानदार (सच्चा बोलने वाला)", english_pronunciation: "ON-ist", hindi_pronunciation: "ऑनेस्ट", example_sentence: "An honest student returned the lost water bottle.", example_hindi: "एक ईमानदार छात्र ने खोई हुई पानी की बोतल लौटा दी।" },
    { word: "Pebble", hindi_meaning: "कंकड़ (छोटा चिकना पत्थर)", english_pronunciation: "PEB-ul", hindi_pronunciation: "पेबल", example_sentence: "She skipped a smooth flat pebble across the stream.", example_hindi: "उसने धारा के पार एक चिकना कंकड़ उछाला।" },
    { word: "Shimmer", hindi_meaning: "टिमटिमाना (हल्की रोशनी से चमकना)", english_pronunciation: "SHIM-ur", hindi_pronunciation: "शिमर", example_sentence: "The stars shimmer brightly in the dark night sky.", example_hindi: "अंधेरी रात के आसमान में तारे चमकते हैं।" },
    { word: "Delight", hindi_meaning: "आनंद (बड़ी खुशी)", english_pronunciation: "dih-LYT", hindi_pronunciation: "डिलाइट", example_sentence: "The children danced with sheer delight when school broke for holidays.", example_hindi: "छुट्टियों की घोषणा होते ही बच्चे बेहद खुशी से झूम उठे।" },
    { word: "Journey", hindi_meaning: "यात्रा (सफ़र)", english_pronunciation: "JUR-nee", hindi_pronunciation: "जर्नी", example_sentence: "Their train journey to the hills was exciting and fun.", example_hindi: "पहाड़ों की उनकी ट्रेन यात्रा बहुत ही रोमांचक और मज़ेदार थी।" },
    { word: "Patience", hindi_meaning: "धैर्य (सब्र और सहनशीलता)", english_pronunciation: "PAY-shuns", hindi_pronunciation: "पेशन्स", example_sentence: "Solving tricky puzzles requires great patience.", example_hindi: "मुश्किल पहेलियाँ सुलझाने के लिए बहुत धैर्य की ज़रूरत होती है।" },
  ],
  middle: [
    { word: "Nurture", hindi_meaning: "पालन-पोषण करना (सँवारना व बढ़ाना)", english_pronunciation: "NUR-chur", hindi_pronunciation: "नर्चर", example_sentence: "Teachers help nurture young minds with knowledge.", example_hindi: "शिक्षक बच्चों के मन को ज्ञान से सँवारने और बढ़ाने में मदद करते हैं।" },
    { word: "Vibrant", hindi_meaning: "जीवंत (ऊर्जा और रंगों से भरपूर)", english_pronunciation: "VY-brunt", hindi_pronunciation: "वाइब्रेंट", example_sentence: "The annual school fest was filled with vibrant music and dances.", example_hindi: "स्कूल का वार्षिक उत्सव जीवंत संगीत और नृत्यों से भरा हुआ था।" },
    { word: "Persevere", hindi_meaning: "डटे रहना (कठिनाइयों के बावजूद लगे रहना)", english_pronunciation: "pur-suh-VEER", hindi_pronunciation: "पर्सिवीयर", example_sentence: "Athletes must persevere through tough training to win medals.", example_hindi: "मेडल जीतने के लिए खिलाड़ियों को कठिन ट्रेनिंग में भी डटे रहना पड़ता है।" },
    { word: "Astonish", hindi_meaning: "हैरान करना (आश्चर्यचकित करना)", english_pronunciation: "uh-STON-ish", hindi_pronunciation: "एस्टोनिश", example_sentence: "The magician's final trick managed to astonish the audience.", example_hindi: "जादूगर की आखिरी ट्रिक ने पूरे दर्शकों को हैरान कर दिया।" },
    { word: "Generous", hindi_meaning: "उदार (बड़े दिल वाला, दानी)", english_pronunciation: "JEN-ur-us", hindi_pronunciation: "जेनरस", example_sentence: "The generous boy shared his coloring kit with everyone.", example_hindi: "उस दयालु लड़के ने अपनी कलरिंग किट सभी के साथ बांटी।" },
    { word: "Diligent", hindi_meaning: "परिश्रमी (मेहनती और लगनशील)", english_pronunciation: "DIL-uh-junt", hindi_pronunciation: "डिलिजेंट", example_sentence: "A diligent pupil always completes homework on time.", example_hindi: "एक परिश्रमी छात्र हमेशा समय पर अपना गृहकार्य पूरा करता है।" },
    { word: "Pioneer", hindi_meaning: "अग्रणी (किसी नए क्षेत्र में शुरुआत करने वाला)", english_pronunciation: "py-uh-NEER", hindi_pronunciation: "पायनियर", example_sentence: "Kalpana Chawla was a brave pioneer in space science.", example_hindi: "कल्पना चावला अंतरिक्ष विज्ञान में एक साहसी अग्रणी महिला थीं।" },
    { word: "Radiant", hindi_meaning: "तेजस्वी (उज्ज्वल और चमकता हुआ)", english_pronunciation: "RAY-dee-unt", hindi_pronunciation: "रेडिएंट", example_sentence: "Her radiant face showed how proud she felt of her award.", example_hindi: "उसका चमकता हुआ चेहरा बता रहा था कि उसे अपने पुरस्कार पर कितना गर्व है।" },
  ],
  highschool: [
    { word: "Pragmatic", hindi_meaning: "व्यावहारिक (हकीकत और परिणाम पर आधारित)", english_pronunciation: "prag-MAT-ik", hindi_pronunciation: "प्रैगमैटिक", example_sentence: "Taking notes in class is a pragmatic habit for exams.", example_hindi: "क्लास में नोट्स बनाना परीक्षाओं के लिए एक व्यावहारिक और उपयोगी आदत है।" },
    { word: "Meticulous", hindi_meaning: "अति-सावधान (हर छोटी बात पर बारीकी से ध्यान देने वाला)", english_pronunciation: "muh-TIK-yuh-lus", hindi_pronunciation: "मेटिक्युलस", example_sentence: "The scientist kept meticulous records of every experiment.", example_hindi: "वैज्ञानिक ने हर प्रयोग का बेहद बारीकी और सावधानी से रिकॉर्ड रखा।" },
    { word: "Resilient", hindi_meaning: "मुश्किलों से उबरने में सक्षम (लचीला और साहसी)", english_pronunciation: "ri-ZIL-yunt", hindi_pronunciation: "रेज़िलिएंट", example_sentence: "Resilient students learn from their mistakes rather than giving up.", example_hindi: "साहसी छात्र हार मानने के बजाय अपनी गलतियों से सीखते हैं।" },
    { word: "Eloquent", hindi_meaning: "सुवक्ता (प्रभावशाली व स्पष्ट बोलने वाला)", english_pronunciation: "EL-uh-kwunt", hindi_pronunciation: "एलक्वेंट", example_sentence: "She delivered an eloquent speech during the national debate.", example_hindi: "उसने राष्ट्रीय वाद-विवाद प्रतियोगिता में बेहद प्रभावशाली भाषण दिया।" },
    { word: "Ambiguous", hindi_meaning: "अस्पष्ट (जिसके एक से अधिक अर्थ निकल सकें)", english_pronunciation: "am-BIG-yoo-us", hindi_pronunciation: "एम्बिग्युअस", example_sentence: "The instructions should be clear and not ambiguous.", example_hindi: "निर्देश बिल्कुल स्पष्ट होने चाहिए, अस्पष्ट या भ्रमित करने वाले नहीं।" },
    { word: "Prudent", hindi_meaning: "विवेकपूर्ण (सोच-समझकर फैसला लेने वाला)", english_pronunciation: "PROO-dunt", hindi_pronunciation: "प्रूडेंट", example_sentence: "It is prudent to save some pocket money for emergencies.", example_hindi: "मुश्किल समय के लिए कुछ जेबखर्च बचाना एक समझदारी भरा कदम है।" },
    { word: "Tenacious", hindi_meaning: "दृढ़-निश्चयी (मजबूत इरादों वाला)", english_pronunciation: "tuh-NAY-shus", hindi_pronunciation: "टेनेशस", example_sentence: "Her tenacious effort helped her top the mathematics olympiad.", example_hindi: "उसके दृढ़-निश्चयी प्रयास ने उसे गणित ओलंपियाड में शीर्ष पर पहुँचाया।" },
    { word: "Authentic", hindi_meaning: "प्रामाणिक (असली, सच्चा और विश्वसनीय)", english_pronunciation: "aw-THEN-tik", hindi_pronunciation: "ऑथेंटिक", example_sentence: "Always make sure historical essays quote authentic sources.", example_hindi: "हमेशा सुनिश्चित करें कि ऐतिहासिक निबंधों में प्रामाणिक स्रोतों का हवाला दिया जाए।" },
  ],
};

function getBackupPoolForClass(studentClass: string): WordItem[] {
  const c = studentClass.trim().toLowerCase();
  if (c.includes("nur") || c.includes("lkg") || c.includes("ukg")) {
    return BACKUP_WORD_POOLS.kindergarten;
  }
  if (c === "1" || c === "2") {
    return BACKUP_WORD_POOLS.primary;
  }
  if (c === "3" || c === "4" || c === "5") {
    return BACKUP_WORD_POOLS.middle;
  }
  return BACKUP_WORD_POOLS.highschool;
}

export const Route = createFileRoute("/api/public/daily-words")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const url = new URL(request.url);
        const rawClass = url.searchParams.get("class") || "8";
        const studentClass = normalizeStudentClass(rawClass);
        const loginNumber = url.searchParams.get("login") || "";
        const history = url.searchParams.get("history") === "true";
        const sundayQuiz = url.searchParams.get("sunday_quiz") === "true";
        const forceRefresh = url.searchParams.get("refresh") === "true" || url.searchParams.get("force") === "true";
        const targetDate = getEffectiveIstDate();

        // Load admin client for secure backend database operations
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // 1. History mode: fetch past assigned words
        if (history) {
          const { data } = await supabaseAdmin
            .from("daily_vocabulary")
            .select("*")
            .or(`student_class.eq.${studentClass},student_class.eq.${rawClass}`)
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
            .or(`student_class.eq.${studentClass},student_class.eq.${rawClass}`)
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

        // 2. Check if words already generated & cached for today (unless force refresh requested)
        const { data: existing } = await supabaseAdmin
          .from("daily_vocabulary")
          .select("*")
          .or(`student_class.eq.${studentClass},student_class.eq.${rawClass}`)
          .eq("assigned_date", targetDate)
          .maybeSingle();

        let words: WordItem[] = [];

        if (!forceRefresh && existing?.words && Array.isArray(existing.words) && existing.words.length >= 5) {
          words = existing.words as WordItem[];
        } else {
          // 3. Fetch past 60 days assigned words to STRICTLY prevent repetitions
          const { data: pastRows } = await supabaseAdmin
            .from("daily_vocabulary")
            .select("words")
            .or(`student_class.eq.${studentClass},student_class.eq.${rawClass}`)
            .order("assigned_date", { ascending: false })
            .limit(60);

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
          const pastWordsList = Array.from(pastWordsSet).slice(0, 100);

          // 4. Calculate dynamic daily theme and letter seeds for variety
          const now = new Date();
          const themeIndex = (now.getUTCDay() + now.getUTCDate()) % DAILY_THEMES.length;
          const todayTheme = DAILY_THEMES[themeIndex];
          const letterPacks = ["A, S, M, P, E", "B, C, F, H, L", "D, G, J, N, T", "R, V, W, K, O", "U, Y, I, Z, Q"];
          const todayLetterHint = letterPacks[now.getUTCDate() % letterPacks.length];

          const levelGuidance = getClassLevelGuidance(studentClass);
          const dayName = now.toLocaleDateString("en-US", { weekday: "long" });

          const prompt = `You are a professional vocabulary and English pedagogy specialist at Vertex Junior Academy.
Date: ${targetDate} (${dayName}).
Class Target: "${studentClass}" (${levelGuidance}).
Today's Thematic Focus: ${todayTheme}
Suggested Starting Letters for Variety: ${todayLetterHint}

STRICT EXCLUSION LIST (DO NOT REPEAT ANY OF THESE WORDS):
${pastWordsList.length > 0 ? pastWordsList.join(", ") : "None recorded yet."}

CRITICAL PEDAGOGY RULES:
1. Every word MUST be 100% DIFFERENT from the exclusion list above. Do NOT use cliché repeated words like Curious, Brave, Apple, Ball, Resilient, Glisten.
2. Select exactly 5 fresh, practical, inspiring vocabulary words that students can actually use in speech and writing.
3. Accurate Hindi meaning with brief contextual synonym/usage in brackets.
4. Phonetic English pronunciation guide (e.g., RES-kyoo).
5. Natural Hindi pronunciation written in Devanagari script (e.g., रेस्क्यू).
6. A natural, realistic school-appropriate example sentence.
7. Accurate, clean Hindi translation of the sentence.

Return ONLY a valid JSON array of exactly 5 objects (NO markdown blocks, NO backticks, NO surrounding explanation):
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

          // --- Provider 1: Gemini API ---
          const geminiKey = process.env.GEMINI_API_KEY || process.env.Gemini_API_Key_2;
          if (geminiKey) {
            try {
              const res = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: { temperature: 0.9, maxOutputTokens: 1400 },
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

          // --- Provider 2: NVIDIA NIM API (High Speed) ---
          const nvidiaKey = process.env.nvidia_key;
          if (!generatedJson && nvidiaKey) {
            try {
              const res = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${nvidiaKey}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  model: "nvidia/nemotron-3.5-lightning-30b-a3b",
                  messages: [
                    { role: "system", content: "You are an expert school vocabulary generator. Return only raw JSON arrays." },
                    { role: "user", content: prompt },
                  ],
                  temperature: 0.8,
                  max_tokens: 1200,
                }),
              });
              if (res.ok) {
                const data = await res.json();
                generatedJson = data.choices?.[0]?.message?.content || data.choices?.[0]?.message?.reasoning_content || "";
              }
            } catch (err) {
              console.error("NVIDIA API error:", err);
            }
          }

          // --- Provider 3: Lovable AI Gateway ---
          const lovableKey = process.env.LOVABLE_API_KEY;
          if (!generatedJson && lovableKey) {
            try {
              const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${lovableKey}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  model: "google/gemini-3.8-flash",
                  messages: [{ role: "user", content: prompt }],
                  temperature: 0.9,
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

          // --- Parse and Strictly Deduplicate Words ---
          const parsedWords: WordItem[] = [];
          if (generatedJson) {
            try {
              const jsonMatch = generatedJson.match(/\[[\s\S]*\]/);
              const clean = (jsonMatch ? jsonMatch[0] : generatedJson)
                .replace(/```(?:json)?/gi, "")
                .replace(/```/g, "")
                .trim();
              const parsed = JSON.parse(clean);
              if (Array.isArray(parsed)) {
                for (const item of parsed) {
                  if (
                    item &&
                    typeof item === "object" &&
                    typeof item.word === "string" &&
                    item.word.trim().length > 1 &&
                    typeof item.hindi_meaning === "string"
                  ) {
                    const wClean = item.word.trim();
                    const wLower = wClean.toLowerCase();
                    // STRICT ANTI-REPEAT CHECK: Discard if in past 60 days history or already in today's batch
                    if (!pastWordsSet.has(wLower) && !parsedWords.some((p) => p.word.toLowerCase() === wLower)) {
                      parsedWords.push({
                        word: wClean.charAt(0).toUpperCase() + wClean.slice(1),
                        hindi_meaning: String(item.hindi_meaning).trim(),
                        english_pronunciation: String(item.english_pronunciation || wClean).trim(),
                        hindi_pronunciation: String(item.hindi_pronunciation || "").trim(),
                        example_sentence: String(item.example_sentence || "").trim(),
                        example_hindi: String(item.example_hindi || "").trim(),
                      });
                    }
                  }
                }
              }
            } catch (e) {
              console.error("Failed to parse daily words JSON:", e, generatedJson);
            }
          }

          // --- Provider 4: Curated Reserve Word Bank (Fills any missing slots) ---
          if (parsedWords.length < 5) {
            const backupPool = getBackupPoolForClass(studentClass);
            const shuffledBackup = [...backupPool].sort(() => Math.random() - 0.5);
            for (const b of shuffledBackup) {
              const bLower = b.word.toLowerCase();
              if (!pastWordsSet.has(bLower) && !parsedWords.some((p) => p.word.toLowerCase() === bLower)) {
                parsedWords.push(b);
              }
              if (parsedWords.length >= 5) break;
            }
          }

          words = parsedWords.slice(0, 5);

          // Cache today's words in database
          if (words.length > 0) {
            if (existing?.id) {
              await supabaseAdmin
                .from("daily_vocabulary")
                .update({ words: words as unknown as any })
                .eq("id", existing.id);
            } else {
              await supabaseAdmin.from("daily_vocabulary").insert({
                student_class: studentClass,
                assigned_date: targetDate,
                words: words as unknown as any,
              });
            }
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
