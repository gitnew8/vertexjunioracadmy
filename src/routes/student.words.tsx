import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Volume2,
  CheckCircle2,
  RotateCcw,
  Snail,
  History,
  Sparkles,
  BookOpen,
  Loader2,
  Trophy,
  Award,
  HelpCircle,
  Check,
  X,
  RefreshCw,
  Download,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { jsPDF } from "jspdf";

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

type QuizQuestion = {
  id: number;
  word: string;
  correct_meaning: string;
  options: string[];
  hindi_pronunciation: string;
  english_pronunciation: string;
  example_sentence: string;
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

  // Sunday Quiz States
  const [quizOpen, setQuizOpen] = useState(false);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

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
      setQuizOpen(false);
    } catch {
      toast.error("इतिहास लोड नहीं हो सका");
    }
  }

  async function startSundayQuiz() {
    if (!session) return;
    setQuizLoading(true);
    setQuizOpen(true);
    setHistoryOpen(false);
    setQuizSubmitted(false);
    setSelectedAnswers({});
    setCurrentQIndex(0);

    try {
      const res = await fetch(`/api/public/daily-words?class=${encodeURIComponent(session.student_class)}&sunday_quiz=true`);
      const data = await res.json();
      if (!data.questions || data.questions.length === 0) {
        toast.info("इस हफ़्ते के कम से कम 5 शब्द डेटाबेस में उपलब्ध होने पर टेस्ट शुरू होगा।");
        setQuizOpen(false);
        return;
      }
      setQuizQuestions(data.questions);
    } catch {
      toast.error("संडे टेस्ट लोड करने में समस्या आई।");
      setQuizOpen(false);
    } finally {
      setQuizLoading(false);
    }
  }

  function handleSelectOption(qId: number, option: string) {
    if (quizSubmitted) return;
    setSelectedAnswers((prev) => ({ ...prev, [qId]: option }));
  }

  function calculateScore(): number {
    let score = 0;
    for (const q of quizQuestions) {
      if (selectedAnswers[q.id] === q.correct_meaning) {
        score++;
      }
    }
    return score;
  }

  function handleSubmitQuiz() {
    if (Object.keys(selectedAnswers).length < quizQuestions.length) {
      const remaining = quizQuestions.length - Object.keys(selectedAnswers).length;
      if (!confirm(`आपने अभी ${remaining} प्रश्नों के उत्तर नहीं दिए हैं। क्या आप अभी सबमिट करना चाहते हैं?`)) {
        return;
      }
    }
    setQuizSubmitted(true);
    const score = calculateScore();
    const percent = Math.round((score / quizQuestions.length) * 100);
    if (percent >= 70) {
      toast.success(`🎉 बहुत खूब! आपने ${quizQuestions.length} में से ${score} अंक प्राप्त किए! सर्टिफिकेट तैयार है!`);
    } else {
      toast.info(`आपने ${quizQuestions.length} में से ${score} अंक प्राप्त किए। इन शब्दों को एक बार और दोहराएँ!`);
    }
  }

  function downloadCertificate() {
    if (!session || quizQuestions.length === 0) return;
    const score = calculateScore();
    const total = quizQuestions.length;
    const dateStr = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const w = doc.internal.pageSize.getWidth();
    const h = doc.internal.pageSize.getHeight();

    // Background
    doc.setFillColor(254, 252, 248);
    doc.rect(0, 0, w, h, "F");

    // Outer Gold Border
    doc.setDrawColor(212, 160, 23);
    doc.setLineWidth(2.5);
    doc.rect(10, 10, w - 20, h - 20);

    // Inner Coral Border
    doc.setDrawColor(190, 30, 45);
    doc.setLineWidth(0.8);
    doc.rect(13, 13, w - 26, h - 26);

    // Accent Thin Border
    doc.setDrawColor(212, 160, 23);
    doc.setLineWidth(0.3);
    doc.rect(15, 15, w - 30, h - 30);

    // School Name
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(190, 30, 45);
    doc.text("VERTEX JUNIOR ACADEMY", w / 2, 32, { align: "center" });

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(110, 110, 110);
    doc.text("Affiliated to Quality Education • Excellence in English & Vocabulary", w / 2, 38, { align: "center" });

    // Ribbon Header
    doc.setFillColor(190, 30, 45);
    doc.roundedRect(w / 2 - 75, 44, 150, 14, 3, 3, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(255, 255, 255);
    doc.text("WORD CHAMPION CERTIFICATE", w / 2, 53, { align: "center" });

    // Subtitle
    doc.setFont("helvetica", "italic");
    doc.setFontSize(12);
    doc.setTextColor(90, 90, 90);
    doc.text("This prestigious certificate is proudly presented to", w / 2, 72, { align: "center" });

    // Student Name
    doc.setFont("helvetica", "bold");
    doc.setFontSize(26);
    doc.setTextColor(20, 40, 90);
    doc.text(session.name.toUpperCase(), w / 2, 88, { align: "center" });

    // Underline
    doc.setDrawColor(212, 160, 23);
    doc.setLineWidth(1);
    const nameWidth = doc.getTextWidth(session.name.toUpperCase());
    doc.line(w / 2 - nameWidth / 2 - 5, 91, w / 2 + nameWidth / 2 + 5, 91);

    // Class & Roll
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(70, 70, 70);
    doc.text(`Class: ${session.student_class}   |   Roll No: ${session.roll_number || "N/A"}`, w / 2, 98, { align: "center" });

    // Citation
    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    doc.setTextColor(40, 40, 40);
    const citation = `for outstanding mastery and stellar performance in the Sunday Weekly Vocab Challenge, scoring ${score} out of ${total} (${Math.round((score / total) * 100)}%) on the vocabulary words of the past 6 days.`;
    doc.text(citation, w / 2, 114, { align: "center", maxWidth: w - 70 });

    // Golden Medal Seal
    doc.setFillColor(245, 230, 180);
    doc.circle(w / 2, 142, 14, "F");
    doc.setDrawColor(212, 160, 23);
    doc.setLineWidth(1.5);
    doc.circle(w / 2, 142, 14, "S");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(160, 100, 10);
    doc.text("VOCAB", w / 2, 140, { align: "center" });
    doc.text("MASTER", w / 2, 145, { align: "center" });

    // Bottom Signatures & Date
    const bottomY = h - 30;

    // Date
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(80, 80, 80);
    doc.text(`Date of Issue: ${dateStr}`, 30, bottomY);
    doc.setDrawColor(180, 180, 180);
    doc.line(30, bottomY - 6, 85, bottomY - 6);

    // Verified Seal
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.setTextColor(120, 120, 120);
    doc.text("Verified by Vertex AI Learning Engine", w / 2, bottomY, { align: "center" });

    // Principal Signature
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(40, 40, 40);
    doc.text("Principal / Academic Head", w - 30, bottomY, { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(100, 100, 100);
    doc.text("Vertex Junior Academy", w - 30, bottomY + 5, { align: "right" });
    doc.setDrawColor(180, 180, 180);
    doc.line(w - 85, bottomY - 6, w - 30, bottomY - 6);

    doc.save(`Word_Champion_Certificate_${session.name.replace(/\s+/g, "_")}.pdf`);
    toast.success("🏆 Word Champion Certificate डाउनलोड हो गया!");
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
  const activeQuestion = quizQuestions[currentQIndex];
  const finalScore = calculateScore();

  return (
    <main className="min-h-screen bg-gradient-to-b from-indigo-50/50 via-background to-muted/30 pb-20">
      <div className="mx-auto w-full max-w-2xl px-4 py-4 sm:px-6">
        {/* Navigation Header */}
        <div className="flex items-center justify-between gap-2">
          <Link to="/student" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition hover:text-foreground">
            <ArrowLeft className="size-4" /> Back to Dashboard
          </Link>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (quizOpen) {
                  setQuizOpen(false);
                } else {
                  startSundayQuiz();
                }
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition shadow-sm ${
                quizOpen
                  ? "bg-amber-500 text-white border-amber-600 hover:bg-amber-600"
                  : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20"
              }`}
            >
              <Trophy className="size-3.5 text-amber-500" />
              {quizOpen ? "Exit Quiz" : "🏆 Sunday Quiz"}
            </button>
            <button
              onClick={() => {
                if (historyOpen) setHistoryOpen(false);
                else loadHistory();
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-bold text-foreground shadow-sm hover:bg-muted"
            >
              <History className="size-3.5 text-primary" />
              {historyOpen ? "Today" : "History"}
            </button>
          </div>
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

        {/* SUNDAY QUIZ VIEW */}
        {quizOpen && (
          <div className="mt-4 space-y-4">
            {quizLoading ? (
              <div className="rounded-3xl border border-border bg-card p-8 text-center shadow-sm">
                <Loader2 className="mx-auto size-8 animate-spin text-primary" />
                <p className="mt-3 font-bold text-foreground">संडे टेस्ट तैयार हो रहा है...</p>
                <p className="text-xs text-muted-foreground">पिछले 6 दिनों के शब्दों के प्रश्न लोड हो रहे हैं</p>
              </div>
            ) : quizQuestions.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-border bg-card p-8 text-center">
                <HelpCircle className="mx-auto size-8 text-muted-foreground" />
                <p className="mt-3 font-bold">टेस्ट के लिए शब्द उपलब्ध नहीं हैं</p>
                <p className="text-xs text-muted-foreground mt-1">पिछले दिनों के कम से कम 5 शब्द होने पर क्विज़ खुलेगा।</p>
                <Button onClick={() => setQuizOpen(false)} className="mt-4" size="sm" variant="outline">
                  वापस जाएँ
                </Button>
              </div>
            ) : quizSubmitted ? (
              /* Quiz Result Card */
              <div className="rounded-3xl border border-border bg-card p-6 text-center shadow-lg">
                <div className="mx-auto grid size-16 place-items-center rounded-full bg-amber-500/10 text-amber-500">
                  <Trophy className="size-8" />
                </div>
                <h2 className="mt-3 text-2xl font-black text-foreground">Sunday Vocab Challenge Result</h2>
                <p className="text-xs text-muted-foreground mt-0.5">कक्षा {session?.student_class} • साप्ताहिक टेस्ट</p>

                <div className="mt-4 rounded-2xl bg-muted/60 p-4">
                  <div className="text-3xl font-black text-primary">
                    {finalScore} <span className="text-base font-bold text-muted-foreground">/ {quizQuestions.length}</span>
                  </div>
                  <div className="text-xs font-bold text-foreground mt-1">
                    Score: {Math.round((finalScore / quizQuestions.length) * 100)}%
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {finalScore === quizQuestions.length
                      ? "🏆 अद्भुत प्रदर्शन! आपने शत-प्रतिशत अंक प्राप्त किए!"
                      : finalScore >= 7
                      ? "🎉 शाबाश! आपका प्रदर्शन बहुत अच्छा रहा!"
                      : "👍 अच्छा प्रयास! जिन प्रश्नों के उत्तर गलत हुए, उन्हें नीचे दोबारा देखें।"}
                  </p>
                </div>

                {/* Word Champion Certificate Button */}
                {finalScore >= 7 && (
                  <div className="mt-5 rounded-2xl border-2 border-amber-500/40 bg-amber-500/5 p-4 text-center">
                    <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      <Award className="size-4" /> Word Champion Certificate Earned!
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      बधाई! आपने इस हफ़्ते के संडे टेस्ट में शानदार स्कोर किया है। अपना सम्मान पत्र डाउनलोड करें:
                    </p>
                    <Button
                      onClick={downloadCertificate}
                      className="mt-3 w-full bg-gradient-to-r from-amber-500 to-amber-600 text-white font-bold shadow-md hover:from-amber-600 hover:to-amber-700"
                    >
                      <Download className="mr-1.5 size-4" /> Download Certificate (PDF)
                    </Button>
                  </div>
                )}

                {/* Review Questions Accordion / List */}
                <div className="mt-6 text-left space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">प्रश्नों की समीक्षा (Answer Key):</h3>
                  {quizQuestions.map((q, idx) => {
                    const userAns = selectedAnswers[q.id];
                    const isCorrect = userAns === q.correct_meaning;
                    return (
                      <div key={q.id} className="rounded-2xl border border-border p-3 text-xs bg-card">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-foreground">
                            {idx + 1}. {q.word} <span className="text-muted-foreground font-normal">({q.hindi_pronunciation})</span>
                          </span>
                          {isCorrect ? (
                            <span className="inline-flex items-center gap-1 font-bold text-emerald-600">
                              <Check className="size-3.5" /> सही
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-bold text-rose-600">
                              <X className="size-3.5" /> गलत
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-muted-foreground">
                          सही अर्थ: <span className="font-semibold text-foreground">{q.correct_meaning}</span>
                        </div>
                        {!isCorrect && userAns && (
                          <div className="text-rose-600">
                            आपका उत्तर: <span className="font-medium">{userAns}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-6 flex gap-2">
                  <Button onClick={startSundayQuiz} variant="outline" className="flex-1 text-xs font-bold">
                    <RefreshCw className="mr-1.5 size-3.5" /> Retake Test
                  </Button>
                  <Button onClick={() => setQuizOpen(false)} className="flex-1 text-xs font-bold">
                    Back to Daily Words
                  </Button>
                </div>
              </div>
            ) : (
              /* Active Question Card */
              activeQuestion && (
                <div className="rounded-3xl border border-border bg-card p-5 sm:p-6 shadow-sm">
                  {/* Progress Header */}
                  <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
                    <span className="inline-flex items-center gap-1 text-primary">
                      <Trophy className="size-3.5 text-amber-500" /> Question {currentQIndex + 1} of {quizQuestions.length}
                    </span>
                    <span>{Object.keys(selectedAnswers).length} / {quizQuestions.length} Answered</span>
                  </div>

                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{ width: `${((currentQIndex + 1) / quizQuestions.length) * 100}%` }}
                    />
                  </div>

                  {/* Word Display */}
                  <div className="mt-6 text-center">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">इस शब्द का सही हिंदी अर्थ चुनें:</span>
                    <div className="mt-2 flex items-center justify-center gap-2">
                      <h2 className="text-3xl font-black text-foreground">{activeQuestion.word}</h2>
                      <button
                        type="button"
                        onClick={() => speakText(activeQuestion.word, "en")}
                        className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary hover:bg-primary/20"
                      >
                        <Volume2 className="size-4" />
                      </button>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 font-mono">
                      🗣️ {activeQuestion.hindi_pronunciation} • /{activeQuestion.english_pronunciation}/
                    </p>
                  </div>

                  {/* 4 Options */}
                  <div className="mt-6 space-y-2.5">
                    {activeQuestion.options.map((opt, optIdx) => {
                      const isSelected = selectedAnswers[activeQuestion.id] === opt;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() => handleSelectOption(activeQuestion.id, opt)}
                          className={`flex w-full items-center justify-between rounded-2xl border p-3.5 text-left text-sm font-semibold transition active:scale-[0.99] ${
                            isSelected
                              ? "border-primary bg-primary/10 text-primary shadow-sm"
                              : "border-border bg-card hover:bg-muted/60 text-foreground"
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className={`grid size-6 place-items-center rounded-full text-xs font-bold ${
                              isSelected ? "bg-primary text-white" : "bg-muted text-muted-foreground"
                            }`}>
                              {String.fromCharCode(65 + optIdx)}
                            </span>
                            <span>{opt}</span>
                          </div>
                          {isSelected && <CheckCircle2 className="size-4 text-primary" />}
                        </button>
                      );
                    })}
                  </div>

                  {/* Navigation Footer */}
                  <div className="mt-6 flex items-center justify-between pt-3 border-t border-border">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={currentQIndex === 0}
                      onClick={() => setCurrentQIndex((prev) => prev - 1)}
                      className="text-xs font-bold"
                    >
                      Previous
                    </Button>

                    {currentQIndex < quizQuestions.length - 1 ? (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setCurrentQIndex((prev) => prev + 1)}
                        className="text-xs font-bold"
                      >
                        Next Question →
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleSubmitQuiz}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                      >
                        Submit Test ✓
                      </Button>
                    )}
                  </div>
                </div>
              )
            )}
          </div>
        )}

        {/* Speed Controls (Only when not in Quiz) */}
        {!quizOpen && (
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
        )}

        {/* Loading State */}
        {!quizOpen && loading && (
          <div className="mt-12 flex flex-col items-center justify-center text-center">
            <Loader2 className="size-8 animate-spin text-primary" />
            <p className="mt-3 font-bold text-foreground">AI शब्द तैयार कर रहा है...</p>
            <p className="text-xs text-muted-foreground">कक्षा {session?.student_class} के नए 5 शब्द लोड हो रहे हैं</p>
          </div>
        )}

        {/* History Mode View */}
        {!quizOpen && historyOpen && !loading && (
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
        {!quizOpen && !historyOpen && !loading && (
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
