import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, BookOpen, Mic, Square, Loader2, Volume2, Sparkles, RotateCcw, CheckCircle2, XCircle, Play, Pause, Headphones, Star, Coins, Trophy, Languages, Share2, GraduationCap, CircleHelp, BookMarked, Camera, ImageUp, ScanText } from "lucide-react";
import { toast, Toaster } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/student/reading-practice")({
  component: GuidedReadingPage,
  head: () => ({ meta: [{ title: "Guided Reading Practice | Vertex Junior Academy" }] }),
});

type Language = "en" | "hi";
type Difficulty = 1 | 2 | 3;
type Story = {
  id: string; title: string; topic: string; level: Difficulty; minClass: number;
  en: string; hi: string; question: string; questionHi: string;
  options: string[]; optionsHi: string[]; answer: number; explanation: string; explanationHi: string;
};
type WordToken = { text: string; normalized: string; word: boolean };
type QuizQuestion = { question: string; options: string[]; answer_index: number; explanation: string };
type WordMeaning = { hindi_meaning?: string; definition?: string; example?: string; part_of_speech?: string };
type TesseractResult = { data: { text: string } };
type TesseractWorker = { recognize: (image: File) => Promise<TesseractResult>; terminate?: () => Promise<void> };
declare global { interface Window { Tesseract?: { createWorker: (languages: string, oem?: number, options?: Record<string, unknown>) => Promise<TesseractWorker> } } }
const STUDENT_SESSION_KEY = "student_session_v2";

const CLASSES = ["LKG", "UKG", "Class 1", "Class 2", "Class 3", "Class 4", "Class 5", "Class 6", "Class 7", "Class 8", "Class 9", "Class 10"];
const STORIES: Story[] = [
 {id:"sunny",title:"Sunny Day",topic:"Nature",level:1,minClass:0,en:"The sun is up. I see a bird. The bird can fly. I am happy. ☀️ 🐦",hi:"सूरज निकला है। मैं चिड़िया देखता हूँ। चिड़िया उड़ सकती है। मैं खुश हूँ। ☀️ 🐦",question:"What can fly?",questionHi:"कौन उड़ सकती है?",options:["A bird","A chair","A cup"],optionsHi:["एक चिड़िया","एक कुर्सी","एक कप"],answer:0,explanation:"A bird can fly.",explanationHi:"चिड़िया उड़ सकती है।"},
 {id:"cat",title:"My Little Cat",topic:"Animals",level:1,minClass:0,en:"I have a cat. It is soft. It likes milk. We play. 🐱",hi:"मेरे पास बिल्ली है। वह मुलायम है। उसे दूध पसंद है। हम खेलते हैं। 🐱",question:"What does the cat like?",questionHi:"बिल्ली को क्या पसंद है?",options:["Milk","Shoes","Stones"],optionsHi:["दूध","जूते","पत्थर"],answer:0,explanation:"The cat likes milk.",explanationHi:"बिल्ली को दूध पसंद है।"},
 {id:"garden",title:"In the Garden",topic:"Nature",level:1,minClass:0,en:"I see a red flower. A bee sits on it. The bee flies away. 🌸 🐝",hi:"मैं लाल फूल देखता हूँ। फूल पर मधुमक्खी बैठती है। फिर वह उड़ जाती है। 🌸 🐝",question:"Who sits on the flower?",questionHi:"फूल पर कौन बैठती है?",options:["A bee","A fish","A dog"],optionsHi:["मधुमक्खी","मछली","कुत्ता"],answer:0,explanation:"A bee sits on the flower.",explanationHi:"फूल पर मधुमक्खी बैठती है।"},
 {id:"seed",title:"A Tiny Seed",topic:"Plants",level:1,minClass:1,en:"Mina planted a tiny seed. She gave it water every day. A green shoot came out. Soon, a small plant grew.",hi:"मीना ने एक छोटा बीज बोया। वह हर दिन उसे पानी देती थी। एक हरा अंकुर निकला। जल्द ही पौधा उग आया।",question:"What helped the seed grow?",questionHi:"बीज को बढ़ने में किसने मदद की?",options:["Water","A toy","A stone"],optionsHi:["पानी","खिलौना","पत्थर"],answer:0,explanation:"Mina watered the seed every day.",explanationHi:"मीना हर दिन बीज को पानी देती थी।"},
 {id:"honesty",title:"The Honest Woodcutter",topic:"Moral story",level:2,minClass:2,en:"A woodcutter dropped his axe into a river. A spirit offered him a golden axe, but he refused because it was not his. The spirit rewarded his honesty with all three axes.",hi:"एक लकड़हारे की कुल्हाड़ी नदी में गिर गई। एक देवता ने उसे सोने की कुल्हाड़ी दी, लेकिन उसने मना कर दिया क्योंकि वह उसकी नहीं थी। देवता ने उसकी ईमानदारी से प्रसन्न होकर उसे तीनों कुल्हाड़ियाँ दे दीं।",question:"Why did the woodcutter refuse the golden axe?",questionHi:"लकड़हारे ने सोने की कुल्हाड़ी क्यों ठुकराई?",options:["It was not his","It was too heavy","It was broken"],optionsHi:["वह उसकी नहीं थी","वह भारी थी","वह टूटी थी"],answer:0,explanation:"He chose honesty over greed.",explanationHi:"उसने लालच के बजाय ईमानदारी चुनी।"},
 {id:"ant-dove",title:"The Ant and the Dove",topic:"Kindness",level:2,minClass:2,en:"An ant fell into a stream. A dove dropped a leaf into the water, and the ant climbed onto it. Later, the ant bit a hunter's foot and saved the dove. Kindness is often returned.",hi:"एक चींटी पानी की धारा में गिर गई। कबूतर ने पानी में पत्ता गिराया और चींटी उस पर चढ़ गई। बाद में चींटी ने शिकारी के पैर पर काटकर कबूतर को बचा लिया। दया का फल अक्सर वापस मिलता है।",question:"How did the dove help the ant?",questionHi:"कबूतर ने चींटी की मदद कैसे की?",options:["With a leaf","With a stone","With a stick"],optionsHi:["पत्ते से","पत्थर से","डंडे से"],answer:0,explanation:"The dove dropped a leaf into the stream.",explanationHi:"कबूतर ने पानी में पत्ता गिराया।"},
 {id:"water",title:"Save Every Drop",topic:"Environment",level:2,minClass:3,en:"Water is essential for every living thing. We use it to drink, cook, clean, and grow food. Turning off a tap and repairing leaks can save many litres of water each day.",hi:"पानी हर जीव के लिए आवश्यक है। हम इसका उपयोग पीने, खाना बनाने, सफाई करने और भोजन उगाने में करते हैं। नल बंद रखने और रिसाव ठीक करने से हर दिन पानी बचता है।",question:"Which action saves water?",questionHi:"कौन-सा काम पानी बचाता है?",options:["Fixing a leaking tap","Leaving taps open","Wasting water"],optionsHi:["रिसता नल ठीक करना","नल खुला छोड़ना","पानी बर्बाद करना"],answer:0,explanation:"Repairing leaks prevents water waste.",explanationHi:"रिसाव ठीक करने से पानी बर्बाद नहीं होता।"},
 {id:"photosynthesis",title:"How Plants Make Food",topic:"Science",level:2,minClass:5,en:"Green plants prepare their own food through photosynthesis. Their leaves use sunlight, water, and carbon dioxide to make food. Chlorophyll captures light energy. Oxygen is released during this process.",hi:"हरे पौधे प्रकाश संश्लेषण द्वारा अपना भोजन बनाते हैं। उनकी पत्तियाँ सूर्य के प्रकाश, पानी और कार्बन डाइऑक्साइड का उपयोग करती हैं। क्लोरोफिल प्रकाश ऊर्जा ग्रहण करता है। इस प्रक्रिया में ऑक्सीजन निकलती है।",question:"Which pigment captures light energy?",questionHi:"प्रकाश ऊर्जा कौन-सा वर्णक ग्रहण करता है?",options:["Chlorophyll","Haemoglobin","Melanin"],optionsHi:["क्लोरोफिल","हीमोग्लोबिन","मेलेनिन"],answer:0,explanation:"Chlorophyll absorbs light energy.",explanationHi:"क्लोरोफिल प्रकाश ऊर्जा ग्रहण करता है।"},
 {id:"constitution",title:"The Indian Constitution",topic:"History and civics",level:3,minClass:6,en:"The Constitution of India came into effect on 26 January 1950. It sets out the structure of government and the rights and duties of citizens. Justice, liberty, equality, and fraternity guide our democratic republic.",hi:"भारत का संविधान 26 जनवरी 1950 को लागू हुआ। यह शासन की संरचना तथा नागरिकों के अधिकारों और कर्तव्यों को निर्धारित करता है। न्याय, स्वतंत्रता, समानता और बंधुता हमारे लोकतांत्रिक गणराज्य का मार्गदर्शन करते हैं।",question:"When did the Constitution come into effect?",questionHi:"संविधान कब लागू हुआ?",options:["26 January 1950","15 August 1947","2 October 1950"],optionsHi:["26 जनवरी 1950","15 अगस्त 1947","2 अक्टूबर 1950"],answer:0,explanation:"It came into effect on 26 January 1950.",explanationHi:"यह 26 जनवरी 1950 को लागू हुआ।"},
 {id:"water-cycle",title:"The Water Cycle",topic:"Earth science",level:3,minClass:6,en:"The water cycle moves water between Earth's surface and the atmosphere. Heat from the Sun causes evaporation. Water vapour cools and condenses into clouds, then returns as precipitation. This cycle replenishes rivers, lakes, and groundwater.",hi:"जल चक्र पृथ्वी की सतह और वायुमंडल के बीच पानी को लगातार स्थानांतरित करता है। सूर्य की गर्मी से वाष्पीकरण होता है। जलवाष्प ठंडी होकर संघनित होती है और बादल बनाती है, फिर वर्षा के रूप में लौटती है।",question:"What is the change from vapour to liquid called?",questionHi:"जलवाष्प से तरल बनने की प्रक्रिया क्या कहलाती है?",options:["Condensation","Evaporation","Combustion"],optionsHi:["संघनन","वाष्पीकरण","दहन"],answer:0,explanation:"Condensation changes vapour into liquid droplets.",explanationHi:"संघनन में जलवाष्प तरल बूंदों में बदलती है।"},
 {id:"climate",title:"Climate and Adaptation",topic:"Geography",level:3,minClass:6,en:"Climate describes the long-term pattern of weather in a region. Temperature, rainfall, altitude, and distance from the sea influence local climate. Plants, animals, and people adapt to these conditions in different ways.",hi:"जलवायु किसी क्षेत्र के मौसम की दीर्घकालिक स्थिति को बताती है। तापमान, वर्षा, ऊँचाई और समुद्र से दूरी स्थानीय जलवायु को प्रभावित करते हैं। पौधे, जानवर और मनुष्य इन परिस्थितियों के अनुसार अनुकूलन करते हैं।",question:"Which factor can influence local climate?",questionHi:"कौन-सा कारक स्थानीय जलवायु को प्रभावित कर सकता है?",options:["Altitude","Book colour","Clock shape"],optionsHi:["ऊँचाई","किताब का रंग","घड़ी का आकार"],answer:0,explanation:"Altitude is one factor that influences climate.",explanationHi:"ऊँचाई जलवायु को प्रभावित करने वाला कारक है।"}
];

function normalizeWord(value: string, language: Language): string {
  const cleaned = value.replace(/[।,.!?;:"'()[\]{}—–-]/g, "").trim();
  return language === "hi" ? cleaned.replace(/\s+/g, "") : cleaned.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9']/g, "");
}
function tokenize(value: string, language: Language): WordToken[] {
  return (value.match(/\S+|\s+/g) ?? []).map((text) => {
    if (/^\s+$/.test(text)) return { text, normalized: "", word: false };
    const normalized = normalizeWord(text, language);
    return { text, normalized, word: normalized.length > 0 };
  });
}
function splitSyllables(value: string, language: Language): string[] {
  const clean = value.replace(/[^\p{L}]/gu, "");
  if (!clean) return [];
  if (language === "hi") return (clean.match(/[क-हक़-य़][़]?(?:्[क-हक़-य़])?[ािीुूृेैोौंःँ]?/g) ?? [clean]).filter(Boolean);
  return clean.toLowerCase().match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy](?!$))?/g) ?? [clean];
}
function wordMatches(expected: string, actual: string): boolean {
  if (!expected || !actual) return false;
  if (expected === actual) return true;
  if (Math.max(expected.length, actual.length) < 5) return false;
  let previous = Array.from({ length: actual.length + 1 }, (_, index) => index);
  for (let i = 1; i <= expected.length; i++) {
    const current = [i];
    for (let j = 1; j <= actual.length; j++) current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + (expected[i - 1] === actual[j - 1] ? 0 : 1));
    previous = current;
  }
  return previous[actual.length] <= (Math.max(expected.length, actual.length) > 7 ? 2 : 1);
}
function GuidedReadingPage() {
  const [schoolClass, setSchoolClass] = useState("Class 3");
  const [language, setLanguage] = useState<Language>("en");
  const [level, setLevel] = useState<Difficulty>(1);
  const [mode, setMode] = useState<"listen" | "self">("listen");
  const [storyId, setStoryId] = useState("honesty");
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [activeWord, setActiveWord] = useState(-1);
  const [transcript, setTranscript] = useState("");
  const [statuses, setStatuses] = useState<Array<"correct" | "wrong" | "pending">>([]);
  const [quiz, setQuiz] = useState<QuizQuestion[] | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [meaning, setMeaning] = useState<{ word: string; loading: boolean; data?: WordMeaning; error?: string } | null>(null);
  const [coins, setCoins] = useState(0);
  const [earned, setEarned] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [pageImage, setPageImage] = useState<File | null>(null);
  const [pagePreview, setPagePreview] = useState<string | null>(null);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrText, setOcrText] = useState("");
  const [ocrProgress, setOcrProgress] = useState("");
  const [savedReportId, setSavedReportId] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const speechRunRef = useRef(0);

  const classIndex = CLASSES.indexOf(schoolClass);
  const classStories = useMemo(() => STORIES.filter((item) => classIndex <= 1 ? item.minClass === 0 : classIndex <= 4 ? item.minClass <= 3 : classIndex <= 8 ? item.minClass >= 3 : item.minClass >= 5), [classIndex]);
  const story = classStories.find((item) => item.id === storyId) ?? classStories.find((item) => item.level === level) ?? classStories[0] ?? STORIES[0];
  const passage = ocrText.trim() || (language === "hi" ? story.hi : story.en);
  const tokens = useMemo(() => tokenize(passage, language), [passage, language]);
  const sentences = useMemo(() => passage.match(/[^.!?।]+[.!?।]*/g)?.map((sentence) => sentence.trim()).filter(Boolean) ?? [passage], [passage]);
  const shelf = classStories.filter((item) => item.level === level || (level === 2 && item.level === 1) || (level === 3 && item.level === 2));
  const wordCount = tokens.filter((token) => token.word).length;
  const correct = statuses.filter((status) => status === "correct").length;
  const wrong = statuses.filter((status) => status === "wrong").length;
  const accuracy = correct + wrong > 0 ? Math.round((correct / (correct + wrong)) * 100) : 0;
  const wpm = elapsed > 0 ? Math.round(correct / (elapsed / 60)) : 0;
  const fluency = statuses.length ? Math.max(0, Math.min(100, Math.round(accuracy * 0.75 + Math.min(100, wpm * 1.5) * 0.25))) : 0;
  const stars = accuracy >= 90 ? 3 : accuracy >= 70 ? 2 : 1;

  useEffect(() => {
    try { setCoins(Number(localStorage.getItem("vertex_reading_coins") || 0) || 0); } catch { setCoins(0); }
  }, []);
  useEffect(() => () => {
    window.speechSynthesis?.cancel();
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, []);

  function stopSpeech() { speechRunRef.current += 1; window.speechSynthesis?.cancel(); setPlaying(false); setActiveWord(-1); }
  function resetPractice() {
    stopSpeech();
    setStatuses([]); setTranscript(""); setQuiz(null); setAnswers({}); setMeaning(null);
    setEarned(false); setCompleted(false); setElapsed(0); setStartedAt(null); setSavedReportId(null);
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    setRecordedUrl(null);
  }
  function selectStory(id: string) { setStoryId(id); resetPractice(); }
  function changeLanguage(value: Language) { setLanguage(value); resetPractice(); }
  function speak(text: string, onEnd?: () => void) {
    if (!("speechSynthesis" in window)) { toast.error("Speech playback is not supported in this browser."); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === "hi" ? "hi-IN" : "en-US";
    utterance.rate = 0.82;
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => setPlaying(false);
    window.speechSynthesis.speak(utterance);
  }
  function listenSentenceBySentence() {
    if (playing) { stopSpeech(); return; }
    const runId = ++speechRunRef.current;
    setPlaying(true);
    let sentenceIndex = 0;
    const playNext = () => {
      if (runId !== speechRunRef.current) return;
      if (sentenceIndex >= sentences.length) { setPlaying(false); setActiveWord(-1); return; }
      const sentence = sentences[sentenceIndex++];
      const startOffset = passage.indexOf(sentence);
      let tokenIndex = 0;
      let charOffset = 0;
      for (let i = 0; i < tokens.length; i++) {
        if (charOffset >= startOffset && tokens[i].word) { tokenIndex = i; break; }
        charOffset += tokens[i].text.length;
      }
      setActiveWord(tokenIndex);
      const utterance = new SpeechSynthesisUtterance(sentence);
      utterance.lang = language === "hi" ? "hi-IN" : "en-US";
      utterance.rate = 0.82;
      utterance.onboundary = (event) => {
        if (runId !== speechRunRef.current) return;
        let offset = 0;
        for (let i = 0; i < tokenIndex; i++) offset += tokens[i].text.length;
        offset += event.charIndex;
        let cumulative = 0;
        for (let i = 0; i < tokens.length; i++) {
          cumulative += tokens[i].text.length;
          if (cumulative > offset && tokens[i].word) { setActiveWord(i); break; }
        }
      };
      utterance.onend = playNext;
      utterance.onerror = () => setPlaying(false);
      window.speechSynthesis.speak(utterance);
    };
    playNext();
  }
  function choosePageImage(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Please select an image file."); return; }
    if (file.size > 12 * 1024 * 1024) { toast.error("Choose an image smaller than 12 MB."); return; }
    setPageImage(file);
    setOcrText("");
    setSavedReportId(null);
    setPagePreview((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(file); });
    toast.success("Photo ready. Extract the text next.");
  }

  async function extractPhotoText() {
    if (!pageImage) { toast.error("Upload a page photo first."); return; }
    setOcrBusy(true);
    setOcrProgress("Loading free browser OCR…");
    try {
      if (!window.Tesseract) {
        await new Promise<void>((resolve, reject) => {
          const existing = document.querySelector<HTMLScriptElement>('script[data-vertex-tesseract="true"]');
          if (existing) {
            if (window.Tesseract) { resolve(); return; }
            existing.addEventListener("load", () => resolve(), { once: true });
            existing.addEventListener("error", () => reject(new Error("OCR engine could not load. Check your internet connection.")), { once: true });
            return;
          }
          const script = document.createElement("script");
          script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
          script.async = true;
          script.dataset.vertexTesseract = "true";
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("OCR engine could not load. Check your internet connection."));
          document.head.appendChild(script);
        });
      }
      if (!window.Tesseract) throw new Error("OCR engine did not initialize. Please retry.");
      setOcrProgress(language === "hi" ? "Loading English and Hindi OCR models…" : "Loading English OCR model…");
      const worker = await window.Tesseract.createWorker(language === "hi" ? "eng+hin" : "eng", 1, {
        logger: (message: { status?: string; progress?: number }) => {
          if (message.status) setOcrProgress(message.status + (typeof message.progress === "number" ? " " + Math.round(message.progress * 100) + "%" : ""));
        },
      });
      try {
        const result = await worker.recognize(pageImage);
        const extracted = result.data.text.replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
        if (extracted.length < 8) throw new Error("Not enough text detected. Try a clearer, well-lit, straight photo.");
        setOcrText(extracted);
        setStatuses([]);
        setTranscript("");
        setCompleted(false);
        setQuiz(null);
        setAnswers({});
        toast.success("Text extracted. Correct any OCR mistakes before reading.");
      } finally { await worker.terminate?.(); }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not read this photo.");
    } finally { setOcrBusy(false); setOcrProgress(""); }
  }

  async function saveReadingReport(audioBlob: Blob, recognized: string, durationSeconds: number, matched: number, missed: number) {
    const rawSession = sessionStorage.getItem(STUDENT_SESSION_KEY) || localStorage.getItem(STUDENT_SESSION_KEY);
    let session: { name?: string; student_class?: string; roll_number?: string; login_number?: string } = {};
    try { if (rawSession) session = JSON.parse(rawSession) as typeof session; } catch { /* Session may have expired. */ }
    const studentName = session.name || "Student";
    const studentClass = session.student_class || schoolClass;
    let studentId: string | null = null;
    if (session.login_number) {
      const { data: student, error } = await supabase.from("students").select("id").eq("login_number", session.login_number).maybeSingle();
      if (error) throw error;
      studentId = student?.id ?? null;
    }
    const ext = audioBlob.type.includes("mp4") ? "mp4" : audioBlob.type.includes("ogg") ? "ogg" : "webm";
    const safeName = (session.login_number || session.name || "student").replace(/[^a-z0-9-_]+/gi, "_").slice(0, 60);
    const audioPath = safeName + "/guided-" + Date.now() + "." + ext;
    const { error: uploadError } = await supabase.storage.from("reading-audio").upload(audioPath, audioBlob, { contentType: audioBlob.type || "audio/webm", upsert: false });
    if (uploadError) throw uploadError;
    const report = {
      report_type: "photo_guided_reading",
      source_text: passage,
      source: pageImage ? "photo_ocr" : "story_library",
      source_image_name: pageImage?.name ?? null,
      matched_words: matched,
      missed_words: missed,
      accuracy_percent: matched + missed > 0 ? Math.round(matched / (matched + missed) * 100) : 0,
      words_per_minute: durationSeconds > 0 ? Math.round(matched / (durationSeconds / 60)) : 0,
      duration_sec: durationSeconds,
      language,
      fluency_note: "Estimated from transcript match and reading speed; not a clinical pronunciation assessment.",
    };
    const { data: saved, error: insertError } = await supabase.from("reading_sessions").insert({
      student_id: studentId,
      student_name: studentName,
      student_class: studentClass,
      language,
      book_name: pageImage ? "Photo reading: " + pageImage.name : "Guided story: " + story.title,
      audio_path: audioPath,
      duration_sec: durationSeconds,
      transcript: recognized,
      ai_analysis: report as never,
    }).select("id").single();
    if (insertError) throw insertError;
    setSavedReportId(saved.id);
  }

  async function showMeaning(rawWord: string) {
    const word = rawWord.replace(/[।,.!?;:"'()[\]{}—–-]/g, "").trim();
    if (!word) return;
    setMeaning({ word, loading: true });
    try {
      const response = await fetch("/api/public/word-meaning", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ word, context: passage.slice(0, 400), source_language: language }) });
      const data = await response.json() as WordMeaning & { error?: string };
      if (!response.ok) throw new Error(data.error || "Meaning could not be loaded.");
      setMeaning({ word, loading: false, data });
    } catch (error) {
      setMeaning({ word, loading: false, error: error instanceof Error ? error.message : "Meaning could not be loaded." });
    }
  }
  async function startRecording() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { toast.error("Audio recording requires a supported browser and HTTPS."); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        setRecordedUrl((previous) => { if (previous) URL.revokeObjectURL(previous); return URL.createObjectURL(blob); });
      };
      recorderRef.current = recorder;
      recorder.start(250);
      setStartedAt(Date.now());
      setRecording(true);
      setStatuses([]);
      setTranscript("");
      setCompleted(false);
      setEarned(false);
      toast.success("Recording started. Read clearly!");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Microphone permission was not granted."); }
  }
  async function stopAndAnalyze() {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") return;
    setRecording(false);
    setBusy(true);
    const duration = startedAt ? Math.max(1, Math.round((Date.now() - startedAt) / 1000)) : 1;
    setElapsed(duration);
    const blob = await new Promise<Blob>((resolve) => {
      recorder.addEventListener("stop", () => resolve(new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" })), { once: true });
      recorder.stop();
    });
    try {
      const form = new FormData();
      form.append("audio", blob, "reading.webm");
      form.append("language", language);
      const response = await fetch("/api/public/sarvam-stt", { method: "POST", body: form });
      const data = await response.json() as { transcript?: string; error?: string };
      if (!response.ok) throw new Error(data.error || "Speech recognition failed.");
      const recognized = (data.transcript || "").trim();
      setTranscript(recognized);
      const spokenWords = recognized.split(/\s+/).map((word) => normalizeWord(word, language)).filter(Boolean);
      let cursor = 0;
      const aligned = tokens.map((token) => {
        if (!token.word) return "pending" as const;
        let match = -1;
        for (let index = cursor; index < Math.min(spokenWords.length, cursor + 4); index++) {
          if (wordMatches(token.normalized, spokenWords[index])) { match = index; break; }
        }
        if (match >= 0) { cursor = match + 1; return "correct" as const; }
        return "wrong" as const;
      });
      setStatuses(aligned);
      setCompleted(true);
      try {
        await saveReadingReport(blob, recognized, duration, aligned.filter((status) => status === "correct").length, aligned.filter((status) => status === "wrong").length);
        toast.success("Reading checked and report saved for your teacher.");
      } catch (saveError) {
        toast.error("Reading was checked, but Supabase could not save the report: " + (saveError instanceof Error ? saveError.message : "Storage or database error"));
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not analyze this recording.");
    } finally { setBusy(false); }
  }
  async function loadQuiz() {
    setQuizLoading(true);
    try {
      const response = await fetch("/api/public/reading-quiz", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passage, language, count: 3 }) });
      const data = await response.json() as { questions?: QuizQuestion[]; error?: string };
      if (!response.ok || !Array.isArray(data.questions) || data.questions.length === 0) throw new Error(data.error || "Quiz service unavailable.");
      setQuiz(data.questions.slice(0, 3));
      setAnswers({});
    } catch {
      setQuiz([{ question: language === "hi" ? story.questionHi : story.question, options: language === "hi" ? story.optionsHi : story.options, answer_index: story.answer, explanation: language === "hi" ? story.explanationHi : story.explanation }]);
      setAnswers({});
      toast.error("Online quiz unavailable; showing the built-in story question.");
    } finally { setQuizLoading(false); }
  }
  function collectReward() {
    if (!completed || earned) return;
    const reward = accuracy >= 90 ? 30 : accuracy >= 70 ? 20 : 10;
    const nextTotal = coins + reward;
    setCoins(nextTotal);
    setEarned(true);
    try {
      localStorage.setItem("vertex_reading_coins", String(nextTotal));
      const rawSession = localStorage.getItem("student_session_v2");
      if (rawSession) {
        const session = JSON.parse(rawSession) as Record<string, unknown>;
        session.reading_coins = (Number(session.reading_coins ?? session.coins ?? 0) || 0) + reward;
        localStorage.setItem("student_session_v2", JSON.stringify(session));
      }
    } catch { /* Keep the reward visible even if browser storage is unavailable. */ }
    toast.success("You earned " + reward + " coins!");
  }
  function shareWithParents() {
    const message = "Vertex Junior Academy — Reading Report\nClass: " + schoolClass + "\nStory: " + story.title + "\nLanguage: " + (language === "hi" ? "Hindi" : "English") + "\nAccuracy: " + accuracy + "%\nFluency: " + fluency + "/100\nReading speed: " + wpm + " correct words/min\nStars: " + "⭐".repeat(stars) + "\nCoins earned: " + (earned ? (accuracy >= 90 ? 30 : accuracy >= 70 ? 20 : 10) : 0) + "\nKeep reading every day!";
    window.open("https://wa.me/?text=" + encodeURIComponent(message), "_blank", "noopener,noreferrer");
  }

  return <div className="min-h-screen bg-gradient-to-b from-sky-50 via-violet-50/40 to-amber-50/50 text-slate-800 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
    <Toaster richColors position="top-center" />
    <header className="sticky top-0 z-20 border-b border-white/70 bg-white/90 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/90"><div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6"><Link to="/student" className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-800"><ArrowLeft className="size-4"/>Back</Link><div className="flex items-center gap-2 font-extrabold"><span className="grid size-9 place-items-center rounded-2xl bg-violet-600 text-white"><BookOpen className="size-5"/></span>Reading Adventure</div><div className="flex items-center gap-1 rounded-full bg-amber-100 px-3 py-2 text-sm font-extrabold text-amber-800"><Coins className="size-4"/>{coins}</div></div></header>
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-r from-violet-600 via-indigo-600 to-sky-500 p-6 text-white shadow-xl sm:p-8"><div className="absolute -right-8 -top-10 size-48 rounded-full border-[28px] border-white/10"/><div className="relative"><span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold uppercase tracking-wider"><Sparkles className="size-4"/>Read · Listen · Grow</span><h1 className="mt-4 text-3xl font-black leading-tight sm:text-4xl">Your reading superpower starts here!</h1><p className="mt-3 max-w-xl text-sm leading-6 text-white/90 sm:text-base">Listen to stories, read aloud, practise tricky words, and collect rewards as your confidence grows.</p><div className="mt-5 flex flex-wrap gap-2 text-sm font-bold"><span className="rounded-full bg-white/15 px-3 py-2"><Headphones className="mr-1 inline size-4"/>Listen & Repeat</span><span className="rounded-full bg-white/15 px-3 py-2"><Trophy className="mr-1 inline size-4"/>Earn coins</span></div></div></section>
      <section className="grid gap-4 rounded-[1.75rem] border border-white bg-white/90 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-2 text-sm font-bold"><span className="flex items-center gap-2"><GraduationCap className="size-4 text-violet-600"/>Class</span><select value={schoolClass} onChange={(event) => { setSchoolClass(event.target.value); const ix = CLASSES.indexOf(event.target.value); const next = STORIES.find((item) => ix <= 1 ? item.minClass === 0 : ix <= 4 ? item.minClass <= 3 : ix <= 8 ? item.minClass >= 3 : item.minClass >= 5); if (next) setStoryId(next.id); resetPractice(); }} disabled={recording || busy} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base dark:border-slate-700 dark:bg-slate-800">{CLASSES.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
        <label className="space-y-2 text-sm font-bold"><span className="flex items-center gap-2"><Languages className="size-4 text-sky-600"/>Language</span><select value={language} onChange={(event) => changeLanguage(event.target.value as Language)} disabled={recording || busy} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base dark:border-slate-700 dark:bg-slate-800"><option value="en">English</option><option value="hi">हिंदी</option></select></label>
        <label className="space-y-2 text-sm font-bold"><span className="flex items-center gap-2"><Star className="size-4 text-amber-500"/>Difficulty</span><select value={level} onChange={(event) => { setLevel(Number(event.target.value) as Difficulty); resetPractice(); }} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base dark:border-slate-700 dark:bg-slate-800"><option value={1}>Level 1 · Beginner</option><option value={2}>Level 2 · Intermediate</option><option value={3}>Level 3 · Advanced</option></select></label>
        <div className="space-y-2 text-sm font-bold"><span>Practice mode</span><div className="grid grid-cols-2 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800"><button onClick={() => { setMode("listen"); stopSpeech(); }} className={"rounded-xl px-2 py-3 text-sm font-extrabold " + (mode === "listen" ? "bg-violet-600 text-white" : "")}><Headphones className="mr-1 inline size-4"/>Listen</button><button onClick={() => { setMode("self"); stopSpeech(); }} className={"rounded-xl px-2 py-3 text-sm font-extrabold " + (mode === "self" ? "bg-sky-600 text-white" : "")}><BookOpen className="mr-1 inline size-4"/>Self-read</button></div></div>
      </section>
      <section className="rounded-[1.75rem] border border-white bg-white/90 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex items-start gap-3"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-sky-100 text-sky-700"><Camera className="size-6"/></span><div className="flex-1"><h2 className="text-xl font-black">Read from your own book</h2><p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">Upload a page photo. Free OCR runs in your browser using Tesseract.js, without a paid OCR API. Your spoken transcript is compared with the extracted text.</p></div></div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-sky-200 bg-sky-50/70 p-4 text-center hover:bg-sky-50 dark:border-sky-900 dark:bg-sky-950/30"><ImageUp className="size-7 text-sky-700"/><span className="mt-2 font-extrabold">Choose page photo</span><span className="mt-1 text-xs text-slate-500">JPG, PNG, WEBP · up to 12 MB</span><input type="file" accept="image/*" capture="environment" className="sr-only" disabled={recording || busy || ocrBusy} onChange={(event) => choosePageImage(event.currentTarget.files?.[0])}/></label>
            {pagePreview && <div className="relative overflow-hidden rounded-2xl border border-slate-200"><img src={pagePreview} alt="Uploaded reading page preview" className="max-h-64 w-full object-contain bg-slate-100"/><button type="button" onClick={() => { setPageImage(null); setOcrText(""); setPagePreview((old) => { if (old) URL.revokeObjectURL(old); return null; }); setStatuses([]); setCompleted(false); }} className="absolute right-2 top-2 rounded-full bg-white px-3 py-1.5 text-xs font-extrabold text-slate-800 shadow">Remove photo</button></div>}
            <button type="button" onClick={extractPhotoText} disabled={!pageImage || ocrBusy || recording || busy} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-sky-600 px-4 py-3 font-extrabold text-white hover:bg-sky-700 disabled:opacity-50">{ocrBusy ? <Loader2 className="size-5 animate-spin"/> : <ScanText className="size-5"/>}{ocrBusy ? "Reading photo…" : "Extract text from photo"}</button>
            {ocrProgress && <p className="text-xs text-slate-500" aria-live="polite">{ocrProgress}</p>}
          </div>
          <div className="space-y-2"><label htmlFor="ocr-passage" className="text-sm font-extrabold">Extracted text (check and edit)</label><textarea id="ocr-passage" value={ocrText} onChange={(event) => { setOcrText(event.target.value); setStatuses([]); setCompleted(false); }} rows={9} placeholder="Text recognized from your photo will appear here. Correct mistakes before reading." className="w-full rounded-2xl border border-slate-200 bg-white p-3 text-base leading-7 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100 dark:border-slate-700 dark:bg-slate-950"/><p className="text-xs leading-5 text-slate-500">Hindi OCR downloads the Hindi language model on first use and needs internet. OCR accuracy depends on photo quality.</p></div>
        </div>
        {savedReportId && <p className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-800"><CheckCircle2 className="size-4"/>Report saved to Supabase · {savedReportId}</p>}
      </section>
      <section className="grid items-start gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="rounded-[1.75rem] border border-white bg-white/90 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center justify-between"><h2 className="text-lg font-black">Story shelf</h2><span className="rounded-full bg-violet-100 px-2.5 py-1 text-xs font-extrabold text-violet-700">{shelf.length} stories</span></div><p className="mt-1 text-sm text-slate-500">Choose a story for your class.</p><div className="mt-4 space-y-2">{shelf.map((item) => <button key={item.id} onClick={() => selectStory(item.id)} disabled={recording || busy} className={"w-full rounded-2xl border p-3 text-left transition hover:shadow-sm " + (story.id === item.id ? "border-violet-300 bg-violet-50 ring-2 ring-violet-200 dark:bg-violet-950/50" : "border-slate-100 bg-white dark:border-slate-800 dark:bg-slate-900")}><span className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-100"><BookMarked className="size-5 text-amber-700"/></span><span className="min-w-0 flex-1"><span className="block font-extrabold">{item.title}</span><span className="mt-1 block text-xs text-slate-500">{item.topic}</span><span className="mt-2 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold">Level {item.level}</span></span>{story.id === item.id && <CheckCircle2 className="size-4 text-violet-600"/>}</span></button>)}</div></aside>
        <div className="space-y-5">
          <section className="overflow-hidden rounded-[1.75rem] border border-white bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className="flex flex-wrap items-start justify-between gap-3 bg-gradient-to-r from-amber-100 via-orange-50 to-pink-100 px-5 py-5 dark:from-amber-950/50 dark:via-slate-900 dark:to-pink-950/40 sm:px-7"><div><div className="text-xs font-extrabold uppercase tracking-widest text-orange-700">{story.topic} · {schoolClass}</div><h2 className="mt-1 text-2xl font-black sm:text-3xl">{story.title}</h2><p className="mt-2 text-sm">{mode === "listen" ? "Listen to each sentence, then repeat it aloud." : "Read the full passage clearly into your microphone."}</p></div><div className="rounded-2xl bg-white/80 p-3 text-center shadow-sm"><BookOpen className="mx-auto size-6 text-violet-600"/><div className="mt-1 text-xs font-bold text-slate-500">{wordCount} words</div></div></div>
            <div className="p-5 sm:p-7">{mode === "listen" && <div className="mb-4 flex items-center justify-between gap-2"><span className="rounded-full bg-violet-50 px-3 py-1.5 text-xs font-extrabold text-violet-700">Sentence-by-sentence listening</span><span className="text-xs text-slate-500">Tap a word for meaning</span></div>}<div lang={language === "hi" ? "hi" : "en"} className={"rounded-3xl border border-slate-100 bg-slate-50/80 p-5 text-xl leading-[2.25] dark:border-slate-800 dark:bg-slate-950/60 sm:p-7 sm:text-2xl " + (language === "hi" ? "font-medium" : "")}>{tokens.map((token, index) => !token.word ? <span key={index}>{token.text}</span> : <button key={index} type="button" onClick={() => { setActiveWord(index); void showMeaning(token.text); }} className={"rounded-md px-0.5 transition-colors " + (activeWord === index ? "bg-yellow-300 text-slate-950 ring-2 ring-yellow-400" : statuses[index] === "correct" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : statuses[index] === "wrong" ? "bg-rose-100 text-rose-800 underline decoration-wavy underline-offset-4 dark:bg-rose-950 dark:text-rose-200" : "hover:bg-violet-100 hover:text-violet-800")} title="Click for syllables and meaning">{token.text}</button>)}</div>
              {mode === "listen" && <div className="mt-4 rounded-2xl bg-violet-50 p-4 text-sm text-violet-900 dark:bg-violet-950/50 dark:text-violet-100"><strong>Listen & Repeat:</strong> {language === "hi" ? "पहले वाक्य सुनें, फिर उसी वाक्य को ज़ोर से दोहराएँ।" : "Listen to the story, pause, and repeat each sentence in a clear voice."}</div>}
              <div className="mt-5 flex flex-wrap gap-3">{mode === "listen" ? <button onClick={listenSentenceBySentence} disabled={recording || busy} className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-violet-600 px-5 py-3 font-extrabold text-white shadow-lg hover:bg-violet-700 disabled:opacity-50">{playing ? <Pause className="size-5"/> : <Play className="size-5"/>}{playing ? "Pause listening" : "Listen to story"}</button> : <button onClick={() => speak(passage)} disabled={recording || busy} className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-violet-600 px-5 py-3 font-extrabold text-white hover:bg-violet-700"><Volume2 className="size-5"/>Hear example</button>}<button onClick={recording ? stopAndAnalyze : startRecording} disabled={busy} className={"inline-flex min-h-12 items-center gap-2 rounded-2xl px-5 py-3 font-extrabold text-white shadow-lg disabled:opacity-50 " + (recording ? "animate-pulse bg-rose-600" : "bg-sky-600 hover:bg-sky-700")}>{busy ? <Loader2 className="size-5 animate-spin"/> : recording ? <Square className="size-5"/> : <Mic className="size-5"/>}{busy ? "Checking reading…" : recording ? "Stop & check" : "Start reading"}</button><button onClick={resetPractice} disabled={recording || busy} className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 font-bold hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700"><RotateCcw className="size-4"/>Try again</button></div>
              {recordedUrl && <div className="mt-4 rounded-2xl border border-sky-100 bg-sky-50 p-4 dark:bg-sky-950/40"><div className="mb-2 flex items-center gap-2 text-sm font-extrabold"><Volume2 className="size-4"/>Listen to your recording</div><audio controls src={recordedUrl} className="w-full"/></div>}
              {transcript && <details className="mt-4 rounded-2xl bg-slate-50 p-4 dark:bg-slate-950"><summary className="cursor-pointer text-sm font-extrabold">Speech recognition transcript</summary><p className="mt-2 leading-relaxed">{transcript}</p></details>}
            </div>
          </section>
          {completed && <section className="rounded-[1.75rem] border border-emerald-100 bg-white p-5 shadow-sm dark:border-emerald-900 dark:bg-slate-900 sm:p-7"><div className="flex flex-wrap items-start justify-between gap-3"><div><span className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-extrabold text-emerald-800"><Trophy className="size-4"/>Reading complete</span><h2 className="mt-3 text-2xl font-black">You did it!</h2><p className="mt-1 text-sm text-slate-500">Every practice makes you a stronger reader.</p></div><div className="text-right"><div className="text-3xl tracking-widest">{"⭐".repeat(stars)}{"☆".repeat(3 - stars)}</div><div className="mt-1 text-xs font-bold text-slate-500">{stars} of 3 stars</div></div></div>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4"><div className="rounded-2xl bg-sky-50 p-4"><div className="text-xs font-bold text-sky-700">Accuracy</div><div className="mt-1 text-2xl font-black">{accuracy}%</div><div className="mt-1 text-xs text-slate-500">{correct} correct words</div></div><div className="rounded-2xl bg-violet-50 p-4"><div className="text-xs font-bold text-violet-700">Fluency</div><div className="mt-1 text-2xl font-black">{fluency}/100</div><div className="mt-1 text-xs text-slate-500">Practice score</div></div><div className="rounded-2xl bg-amber-50 p-4"><div className="text-xs font-bold text-amber-700">Reading speed</div><div className="mt-1 text-2xl font-black">{wpm}</div><div className="mt-1 text-xs text-slate-500">Correct words/min</div></div><div className="rounded-2xl bg-rose-50 p-4"><div className="text-xs font-bold text-rose-700">Words to practise</div><div className="mt-1 text-2xl font-black">{wrong}</div><div className="mt-1 text-xs text-slate-500">Review these words</div></div></div>
            {wrong > 0 && <div className="mt-4 rounded-2xl bg-rose-50 p-4"><div className="font-extrabold text-rose-800">Let’s practise tricky words</div><div className="mt-2 flex flex-wrap gap-2">{tokens.map((token, index) => token.word && statuses[index] === "wrong" ? <button key={index} onClick={() => { speak(token.text); void showMeaning(token.text); }} className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-sm font-bold text-rose-700">{token.text}<Volume2 className="ml-1 inline size-3.5"/></button> : null)}</div></div>}
            <div className="mt-5 flex flex-wrap gap-3"><button onClick={collectReward} disabled={earned} className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-amber-400 px-5 py-3 font-extrabold text-amber-950 hover:bg-amber-300 disabled:opacity-60"><Coins className="size-5"/>{earned ? "Reward collected" : "Collect " + (accuracy >= 90 ? 30 : accuracy >= 70 ? 20 : 10) + " coins"}</button><button onClick={loadQuiz} disabled={quizLoading} className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-violet-600 px-5 py-3 font-extrabold text-white hover:bg-violet-700 disabled:opacity-60">{quizLoading ? <Loader2 className="size-5 animate-spin"/> : <CircleHelp className="size-5"/>}Comprehension quiz</button><button onClick={shareWithParents} className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-emerald-200 px-4 py-3 font-extrabold text-emerald-800 hover:bg-emerald-50"><Share2 className="size-4"/>Share with parents</button></div>
          </section>}
          {quiz && <section className="rounded-[1.75rem] border border-white bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7"><div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-violet-100 text-violet-700"><CircleHelp className="size-6"/></span><div><h2 className="text-xl font-black">Quick story quiz</h2><p className="text-sm text-slate-500">Choose the best answer.</p></div><div className="ml-auto rounded-full bg-emerald-100 px-3 py-1.5 text-sm font-extrabold">{quiz.filter((item, index) => answers[index] === item.answer_index).length}/{quiz.length}</div></div><div className="mt-5 space-y-5">{quiz.map((item, questionIndex) => <div key={questionIndex} className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800"><div className="font-extrabold">{questionIndex + 1}. {item.question}</div><div className="mt-3 grid gap-2 sm:grid-cols-2">{item.options.map((option, optionIndex) => { const answered = answers[questionIndex] !== undefined; const isCorrect = optionIndex === item.answer_index; const selected = answers[questionIndex] === optionIndex; const className = answered && isCorrect ? "border-emerald-400 bg-emerald-50 text-emerald-900" : answered && selected ? "border-rose-400 bg-rose-50 text-rose-900" : "border-slate-200 hover:border-violet-300 hover:bg-violet-50"; return <button key={optionIndex} disabled={answered} onClick={() => setAnswers((previous) => ({ ...previous, [questionIndex]: optionIndex }))} className={"flex items-center gap-2 rounded-xl border p-3 text-left text-sm font-semibold " + className}>{answered && isCorrect && <CheckCircle2 className="size-4 shrink-0"/>}{answered && selected && !isCorrect && <XCircle className="size-4 shrink-0"/>}{option}</button>; })}</div>{answers[questionIndex] !== undefined && <p className="mt-3 text-sm text-slate-500">{item.explanation}</p>}</div>)}</div><div className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm font-bold text-amber-900">Quiz score: {quiz.filter((item, index) => answers[index] === item.answer_index).length} out of {quiz.length}</div></section>}
        </div>
      </section>
      <footer className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white bg-white/70 px-5 py-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/70"><span>Vertex Junior Academy · Reading practice</span><span>Clear reading matters more than speed.</span><button onClick={() => { const index = shelf.findIndex((item) => item.id === story.id); const next = shelf[(index + 1) % Math.max(shelf.length, 1)]; if (next) selectStory(next.id); }} className="rounded-full bg-violet-100 px-3 py-2 font-extrabold text-violet-800">Next story →</button></footer>
    </main>
    {meaning && <div role="dialog" aria-modal="true" aria-label={"Word meaning: " + meaning.word} className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 px-4 py-6" onClick={() => setMeaning(null)}><div onClick={(event) => event.stopPropagation()} className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-[2rem] border border-white bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"><div className="flex items-start justify-between gap-3"><div><div className="text-xs font-extrabold uppercase tracking-widest text-violet-600">Word explorer</div><h2 className="mt-1 break-words text-2xl font-black">{meaning.word}</h2><p className="mt-1 text-sm text-slate-500">Sound it out, then learn its meaning.</p></div><button onClick={() => setMeaning(null)} className="rounded-full bg-slate-100 px-3 py-2 text-sm font-bold">Close</button></div><div className="mt-4 rounded-2xl bg-violet-50 p-4"><div className="text-xs font-extrabold uppercase tracking-wider text-violet-700">Syllable practice</div><div className="mt-2 flex flex-wrap gap-1.5">{splitSyllables(meaning.word, language).map((part, index) => <span key={part + "-" + index} className="rounded-xl bg-white px-3 py-2 text-lg font-black text-violet-800 shadow-sm">{part}</span>)}</div><button onClick={() => speak(meaning.word)} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 font-bold text-white"><Volume2 className="size-4"/>Hear word</button></div>{meaning.loading ? <div className="mt-5 flex items-center gap-2 text-sm text-slate-500"><Loader2 className="size-4 animate-spin"/>Finding meaning…</div> : meaning.error ? <p className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{meaning.error}</p> : meaning.data && <div className="mt-5 space-y-4 text-sm"><div><div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">हिंदी अर्थ</div><p className="mt-1 text-lg font-bold">{meaning.data.hindi_meaning || "अर्थ उपलब्ध नहीं है।"}</p></div><div><div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Simple meaning</div><p className="mt-1 leading-relaxed">{meaning.data.definition || "No simple definition was returned."}</p></div><div><div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Example</div><p className="mt-1 italic text-slate-600">{meaning.data.example || "No example was returned."}</p></div>{meaning.data.part_of_speech && <p className="text-xs text-slate-500">Part of speech: {meaning.data.part_of_speech}</p>}</div>}</div></div>}
  </div>;
}
