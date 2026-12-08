import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Volume2, CheckCircle2, RotateCcw, Snail, History, Sparkles, BookOpen, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/student/words")({
  component: DailyWordsPage,
  head: () => ({
    meta: [
      { title: "Daily Word Meaning | Vertex Junior Academy" },
      { name: "description", content: "Learn 5 New English Words Every Day with correct pronunciation and Hindi meanings." },
      { property: "og:title", content: "Daily Word Meaning — Learn 5 Words Daily" },
    ],
  }),
});

const SESSION_KEY = "student_session_v2";
type Session = { name: string; student_class: string; roll_number: string; login_number: string };

type WordItem = {
  word: string;
  hindi_meaning: string;
  english_pronunciation: string;
  hindi_pronunciation: string;
  example_sentence: string;
  example_hindi: string;
};

function DailyWordsPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [words, setWords] = useState<WordItem[]>([]);
  const [learnedWords, setLearnedWords] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSlow, setIsSlow] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyList, setHistoryList] = useState<any[]>([]);
  const [speakingWord, setSpeakingWord] = useState<string | null>(null);

  useEffect(() => {
    const raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);

    if (!raw) {
      window.location.href = "/student";
      return;
    }
    const sess = JSON.parse(raw) as Session;
    setSession(sess);
    fetchDailyWords(sess.student_class, sess.login_number);
  }, []);

  async function fetchDailyWords(sClass: string, sLogin: string) {
    setLoading(true);
    try {
      const res = await fetch(`/api/public/daily-words?class=${encodeURIComponent(sClass)}&login=${encodeURIComponent(sLogin)}`);
      const data = await res.json();
      setWords(data.words || []);
      setLearnedWords(data.learned_words || []);
    } catch (e) {
      toast.error("शब्द लोड करने में समस्या आई।");
    } finally {
      setLoading(false);
    }
  }

  async function loadHistory() {
    if (!session) return;
    try {
      const res = await fetch(`/api/public/daily-words?class=${encodeURIComponent(session.student_class)}&history=true`);
      const data = await res.json();
      setHistoryList(data.history || []);
      setHistoryOpen(true);
    } catch {
      toast.error("इतिहास लोड नहीं हो सका");
    }
  }

  function speakText(text: string, lang: "en" | "hi") {
    if (!("speechSynthesis" in window)) {
      toast.error("आपके ब्राउज़र में वॉइस सपोर्ट नहीं है।");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang === "hi" ? "hi-IN" : "en-IN";
    utterance.rate = isSlow ? 0.65 : 0.95;
    
    setSpeakingWord(text);
    utterance.onend = () => setSpeakingWord(null);
    utterance.onerror = () => setSpeakingWord(null);
    window.speechSynthesis.speak(utterance);
  }

  async function toggleLearned(word: string) {
    if (!session) return;
    const isLearned = learnedWords.includes(word);
    const updated = isLearned ? learnedWords.filter((w) => w !== word) : [...learnedWords, word];
    setLearnedWords(updated);

    try {
      await fetch("/api/public/daily-words", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          login_number: session.login_number,
          student_class: session.student_class,
          word,
          learned: !isLearned,
        }),
      });
      if (!isLearned && updated.length === words.length && words.length > 0) {
        toast.success("🎉 शाबाश! आपने आज के सभी 5 शब्द सीख लिए!");
      }
    } catch {
      toast.error("प्रगति सुरक्षित नहीं हो सकी।");
    }
  }

  const learnedCount = learnedWords.length;
  const progressPercent = words.length > 0 ? Math.round((learnedCount / words.length) * 100) : 0;

  return (
    <main className="min-h-screen bg-gradient-to-b from-indigo-50/50 via-background to-muted/30 pb-20">
      <div className="mx-auto w-full max-w-2xl px-4 py-4 sm:px-6">
        {/* Navigation Header */}
        <div className="flex items-center justify-between">
          <Link to="/student" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition hover:text-foreground">
            <ArrowLeft className="size-4" /> Back to Dashboard
          </Link>
          <button
            onClick={() => {
              if (historyOpen) setHistoryOpen(false);
              else loadHistory();
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-bold text-foreground shadow-sm hover:bg-muted"
          >
            <History className="size-3.5 text-primary" />
            {historyOpen ? "Today's Words" : "Word History"}
          </button>
        </div>

        {/* Feature Hero Banner */}
        <div className="mt-4 overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-800 p-6 text-white shadow-xl shadow-indigo-600/15">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold tracking-wider uppercase backdrop-blur">
              <Sparkles className="size-3 text-amber-300" /> Class {session?.student_class}
            </span>
            <span className="text-xs text-indigo-100">Daily 4:00 AM Reset</span>
          </div>
          <h1 className="mt-2 text-2xl font-black sm:text-3xl">Daily Word Meaning</h1>
          <p className="mt-1 text-sm text-indigo-100 font-medium">Learn 5 New Words Every Day • सही उच्चारण और हिंदी अर्थ</p>

          {/* Progress Bar */}
          <div className="mt-5 rounded-2xl bg-black/20 p-3.5 backdrop-blur">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>Today's Progress</span>
              <span className="text-amber-300">{learnedCount} / {words.length || 5} Learned ({progressPercent}%)</span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Speed Controls */}
        <div className="mt-4 flex items-center justify-between rounded-2xl border border-border bg-card/80 p-3 shadow-sm backdrop-blur">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <Volume2 className="size-4 text-primary" />
            <span>Tap 🔊 to listen pronunciation</span>
          </div>
          <button
            onClick={() => setIsSlow(!isSlow)}
            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-bold transition ${
              isSlow ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30" : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            <Snail className="size-3.5" /> Slow Audio: {isSlow ? "ON" : "OFF"}
          </button>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="mt-12 flex flex-col items-center justify-center text-center">
            <Loader2 className="size-8 animate-spin text-primary" />
            <p className="mt-3 font-bold text-foreground">AI शब्द तैयार कर रहा है...</p>
            <p className="text-xs text-muted-foreground">कक्षा {session?.student_class} के नए 5 शब्द लोड हो रहे हैं</p>
          </div>
        )}

        {/* History Mode View */}
        {historyOpen && !loading && (
          <div className="mt-4 space-y-4">
            <h2 className="text-base font-extrabold text-foreground flex items-center gap-2">
              <History className="size-4 text-primary" /> Previous Days Vocabulary
            </h2>
            {historyList.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
                कोई पिछला इतिहास उपलब्ध नहीं है।
              </p>
            ) : (
              historyList.map((item) => (
                <div key={item.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                  <div className="text-xs font-bold text-primary mb-2">📅 {new Date(item.assigned_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</div>
                  <div className="grid gap-2">
                    {(item.words as WordItem[])?.map((w, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs py-1 border-b border-border/50 last:border-0">
                        <div>
                          <span className="font-bold text-foreground">{w.word}</span>
                          <span className="ml-2 text-muted-foreground">({w.hindi_pronunciation})</span>
                        </div>
                        <span className="font-semibold text-primary">{w.hindi_meaning}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Today's Words List */}
        {!historyOpen && !loading && (
          <div className="mt-4 space-y-3.5">
            {words.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-border bg-card p-8 text-center">
                <BookOpen className="mx-auto size-8 text-primary" />
                <p className="mt-3 font-bold">आज के शब्द उपलब्ध नहीं हो सके</p>
                <Button onClick={() => session && fetchDailyWords(session.student_class, session.login_number)} className="mt-3" size="sm">
                  पुनः प्रयास करें
                </Button>
              </div>
            ) : (
              words.map((w, index) => {
                const isLearned = learnedWords.includes(w.word);
                const isSpeakingThis = speakingWord === w.word;

                return (
                  <div
                    key={index}
                    className={`relative overflow-hidden rounded-3xl border transition-all duration-300 ${
                      isLearned
                        ? "border-emerald-500/40 bg-emerald-500/[0.04] shadow-sm"
                        : "border-border bg-card shadow-sm hover:shadow-md"
                    }`}
                  >
                    <div className="p-4 sm:p-5">
                      {/* Top Bar: Word, Pronunciation & Speaker */}
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="grid size-6 place-items-center rounded-full bg-primary/10 text-xs font-black text-primary">
                              {index + 1}
                            </span>
                            <h2 className="text-xl font-black tracking-tight text-foreground sm:text-2xl">
                              {w.word}
                            </h2>
                          </div>
                          {/* Pronunciation phonetic tag */}
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px]">
                              🗣️ {w.hindi_pronunciation}
                            </span>
                            <span className="font-mono text-[11px]">/{w.english_pronunciation}/</span>
                          </div>
                        </div>

                        {/* Speaker & Audio Buttons */}
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => speakText(w.word, "en")}
                            title="Listen English pronunciation"
                            className={`grid size-9 place-items-center rounded-2xl transition active:scale-95 ${
                              isSpeakingThis ? "bg-primary text-primary-foreground animate-pulse" : "bg-primary/10 text-primary hover:bg-primary/20"
                            }`}
                          >
                            <Volume2 className="size-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => speakText(w.hindi_meaning, "hi")}
                            title="हिंदी अर्थ सुनें"
                            className="grid size-9 place-items-center rounded-2xl bg-amber-500/10 text-amber-600 hover:bg-amber-500/20 active:scale-95"
                          >
                            <span className="text-xs font-bold">हिन्दी</span>
                          </button>
                        </div>
                      </div>

                      {/* Hindi Meaning Box */}
                      <div className="mt-3.5 rounded-2xl bg-muted/60 p-3 text-sm">
                        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">हिंदी अर्थ: </span>
                        <span className="font-bold text-foreground text-base">{w.hindi_meaning}</span>
                      </div>

                      {/* Example Sentence Box */}
                      <div className="mt-3 rounded-2xl border border-border/60 bg-card p-3 text-xs leading-relaxed">
                        <div className="font-semibold text-foreground">
                          📝 <span className="font-mono text-primary">Example:</span> "{w.example_sentence}"
                        </div>
                        <div className="mt-1 text-muted-foreground">
                          🇮🇳 <span className="font-medium">अनुवाद:</span> "{w.example_hindi}"
                        </div>
                      </div>

                      {/* Bottom Actions */}
                      <div className="mt-4 flex items-center justify-between border-t border-border/50 pt-3">
                        <button
                          type="button"
                          onClick={() => speakText(w.example_sentence, "en")}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
                        >
                          <RotateCcw className="size-3" /> Replay Example
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleLearned(w.word)}
                          className={`inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-bold transition active:scale-95 ${
                            isLearned
                              ? "bg-emerald-600 text-white shadow-sm hover:bg-emerald-700"
                              : "border border-border bg-card text-foreground hover:bg-muted"
                          }`}
                        >
                          <CheckCircle2 className={`size-4 ${isLearned ? "text-white" : "text-muted-foreground"}`} />
                          {isLearned ? "Learned ✓" : "Mark as Learned"}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </main>
  );
}
