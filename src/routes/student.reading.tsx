import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Mic, Square, ArrowLeft, BookOpen, Loader2, Award, Camera, ExternalLink, ScanText } from "lucide-react";
import { toast, Toaster } from "sonner";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/student/reading")({
  component: ReadingPage,
  head: () => ({
    meta: [
      { title: "NCERT Reading Practice | Vertex Junior Academy" },
      { name: "description", content: "Choose an NCERT book and chapter, read a page aloud, and get feedback on your reading." },
      { property: "og:title", content: "NCERT Reading Practice | Vertex Junior Academy" },
      { property: "og:description", content: "Choose an NCERT book and chapter, read a page aloud, and get feedback on your reading." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const SESSION_KEY = "student_session_v2";
type Session = { name: string; student_class: string; roll_number: string; login_number: string };

type Analysis = {
  pronunciation_score: number;
  fluency: string;
  reading_speed: string;
  confidence: string;
  words_per_minute: number;
  common_mistakes: string[];
  improvement_tips: string[];
  overall_grade: string;
  summary: string;
  passage_match_score?: number;
  missed_or_changed_words?: string[];
};

type NcertChapter = {
  subject: string;
  subjectLabel?: string;
  bookTitle: string;
  chapterNo: number;
  chapterTitle?: string;
  code: string;
  pdf_url: string;
  medium: string;
};

const CLASSES = Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`);

function ReadingPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [studentClass, setStudentClass] = useState("");
  const [language, setLanguage] = useState<"en" | "hi">("en");
  const [bookName, setBookName] = useState("");
  const [chapters, setChapters] = useState<NcertChapter[]>([]);
  const [subject, setSubject] = useState("");
  const [bookTitle, setBookTitle] = useState("");
  const [chapterCode, setChapterCode] = useState("");
  const [pageNumber, setPageNumber] = useState(1);
  const [referenceText, setReferenceText] = useState("");
  const [ocrBusy, setOcrBusy] = useState(false);
  const pagePhotoRef = useRef<HTMLInputElement>(null);

  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<"idle" | "recording" | "processing" | "uploading" | "done">("idle");
  const [result, setResult] = useState<{ analysis: Analysis; audioUrl: string } | null>(null);

  const mediaRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startRef = useRef<number>(0);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stoppingRef = useRef(false);
  const mimeRef = useRef<string>("audio/webm");

  useEffect(() => {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (raw) {
      const s = JSON.parse(raw) as Session;
      setSession(s);
      setStudentClass(s.student_class || "");
    }
  }, []);

  useEffect(() => {
    const classNumber = Number(studentClass.match(/\d+/)?.[0]);
    if (!classNumber || classNumber < 1 || classNumber > 12) {
      setChapters([]);
      return;
    }
    let active = true;
    fetch(`/data/ncert-chapters-class-${classNumber}.json`)
      .then((response) => {
        if (!response.ok) throw new Error("NCERT catalog is unavailable");
        return response.json() as Promise<NcertChapter[]>;
      })
      .then((rows) => {
        if (active) setChapters(rows);
      })
      .catch(() => {
        if (active) {
          setChapters([]);
          toast.error("NCERT books could not be loaded for this class");
        }
      });
    return () => { active = false; };
  }, [studentClass]);

  useEffect(() => () => {
    if (tickRef.current) clearInterval(tickRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
  }, []);

  const MAX_SEC = 600; // 10 minutes
  const availableChapters = chapters.filter((item) =>
    item.medium.toLowerCase().startsWith(language === "hi" ? "hindi" : "english"),
  );
  const subjects = [...new Set(availableChapters.map((item) => item.subjectLabel || item.subject))]
    .sort((a, b) => a.localeCompare(b));
  const books = [...new Set(availableChapters
    .filter((item) => (item.subjectLabel || item.subject) === subject)
    .map((item) => item.bookTitle))]
    .sort((a, b) => a.localeCompare(b));
  const bookChapters = availableChapters
    .filter((item) => (item.subjectLabel || item.subject) === subject && item.bookTitle === bookTitle)
    .sort((a, b) => a.chapterNo - b.chapterNo);
  const selectedChapter = bookChapters.find((item) => item.code === chapterCode) ?? null;

  function changeLanguage(nextLanguage: "en" | "hi") {
    setLanguage(nextLanguage);
    setSubject("");
    setBookTitle("");
    setChapterCode("");
    setReferenceText("");
  }

  async function readPagePhoto(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Choose a photo of the book page");
      return;
    }
    setOcrBusy(true);
    try {
      const image = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read that photo"));
        reader.onerror = () => reject(reader.error || new Error("Could not read that photo"));
        reader.readAsDataURL(file);
      });
      const response = await fetch("/api/public/reading-ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image, language }),
      });
      const data = await response.json() as { text?: string; error?: string };
      if (!response.ok || !data.text) throw new Error(data.error || "Could not read text from that photo");
      setReferenceText(data.text);
      toast.success("Page text added — review it before recording");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not scan the page");
    } finally {
      setOcrBusy(false);
      if (pagePhotoRef.current) pagePhotoRef.current.value = "";
    }
  }

  function pickMime() {
    const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
    for (const c of candidates) {
      if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported?.(c)) return c;
    }
    return "";
  }

  /** Creates a MediaRecorder on the live stream. Auto-restarts if it dies early. */
  function attachRecorder(stream: MediaStream) {
    const mime = pickMime();
    const mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    mimeRef.current = (mr.mimeType || mime || "audio/webm").split(";")[0];

    mr.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        chunksRef.current.push(e.data);
        console.log("[reading] audio chunk received", e.data.size, "bytes; total chunks", chunksRef.current.length);
      }
    };
    mr.onerror = (e: any) => {
      console.error("[reading] MediaRecorder error", e?.error || e);
      if (!stoppingRef.current) restartRecorder("recorder error");
    };
    mr.onstop = () => {
      if (!stoppingRef.current) {
        console.warn("[reading] unexpected stop — recorder ended before user pressed Stop");
        restartRecorder("unexpected stop");
      }
    };
    // timeslice keeps data flowing so nothing is lost if the recorder dies mid-session
    mr.start(1000);
    mediaRef.current = mr;
    console.log("[reading] recorder started; mimeType =", mr.mimeType);
  }

  function restartRecorder(reason: string) {
    const stream = streamRef.current;
    if (!stream || stoppingRef.current) return;
    const live = stream.getAudioTracks().some((t) => t.readyState === "live");
    if (!live) {
      console.error("[reading] microphone track ended:", reason);
      toast.error("Microphone disconnected", { description: "Tap the mic again to resume — your audio so far is safe." });
      return;
    }
    console.log("[reading] restarting recorder after:", reason);
    try {
      attachRecorder(stream);
      toast.info("Recording resumed automatically");
    } catch (err) {
      console.error("[reading] restart failed", err);
    }
  }

  async function start() {
    if (!studentClass) return toast.error("Please choose your class");
    if (!bookName.trim()) return toast.error("Enter your book name");
    if (selectedChapter && !referenceText.trim()) return toast.error("Scan or enter this page's text before recording");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true },
      });
      streamRef.current = stream;
      chunksRef.current = [];
      stoppingRef.current = false;

      stream.getAudioTracks().forEach((t) => {
        t.onended = () => {
          console.warn("[reading] audio track ended");
          if (!stoppingRef.current) {
            toast.error("Microphone stopped", { description: "Check mic permission, then tap Stop to submit what was recorded." });
          }
        };
      });

      attachRecorder(stream);
      startRef.current = Date.now();
      setElapsed(0);
      setRecording(true);
      setStatus("recording");
      setResult(null);
      console.log("[reading] recording started at", new Date().toISOString(), "· max", MAX_SEC, "s");

      tickRef.current = setInterval(() => {
        const s = Math.floor((Date.now() - startRef.current) / 1000);
        setElapsed(s);
        // keep the recorder alive if the browser silently killed it
        if (!stoppingRef.current && mediaRef.current && mediaRef.current.state === "inactive") {
          restartRecorder("watchdog found inactive recorder");
        }
        if (s >= MAX_SEC) {
          console.log("[reading] 10 minute limit reached — auto submitting");
          toast.info("10 minute limit reached — submitting…");
          stopAndSubmit();
        }
      }, 500);
    } catch (e: any) {
      console.error("[reading] getUserMedia failed", e);
      toast.error(e?.message || "Microphone not available", {
        description: "Allow microphone access in your browser and try again.",
      });
    }
  }

  async function stopAndSubmit() {
    if (busy || stoppingRef.current) return;
    const mr = mediaRef.current;
    if (!mr) return;
    stoppingRef.current = true;
    setBusy(true);
    setRecording(false);
    setStatus("processing");
    if (tickRef.current) { clearInterval(tickRef.current); tickRef.current = null; }
    const durationSec = Math.max(1, Math.floor((Date.now() - startRef.current) / 1000));
    console.log("[reading] stopping. duration =", durationSec, "s");

    const blob: Blob = await new Promise((resolve) => {
      const finish = () => {
        const b = new Blob(chunksRef.current, { type: mimeRef.current || "audio/webm" });
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        console.log("[reading] final blob", b.size, "bytes from", chunksRef.current.length, "chunks");
        resolve(b);
      };
      if (mr.state === "inactive") return finish();
      mr.onstop = finish;
      mr.stop();
    });

    if (blob.size < 2048) {
      console.warn("[reading] recording too small", blob.size);
      toast.error("That recording was empty — please try again.");
      setBusy(false);
      setStatus("idle");
      return;
    }

    try {
      // 1) Upload audio
      const ext = mimeRef.current.includes("mp4") ? "mp4" : mimeRef.current.includes("ogg") ? "ogg" : "webm";
      const ts = Date.now();
      const safeName = (session?.name || "student").replace(/[^a-z0-9-_]+/gi, "_");
      const path = `${safeName}/${ts}.${ext}`;
      setStatus("uploading");
      console.log("[reading] upload started ->", path);
      const { error: upErr } = await supabase.storage
        .from("reading-audio")
        .upload(path, blob, { contentType: mimeRef.current, upsert: false });
      if (upErr) throw upErr;
      console.log("[reading] upload completed");

      // 2) Analyze
      const fd = new FormData();
      fd.append("audio", blob, `reading.${ext}`);
      fd.append("language", language);
      fd.append("student_class", studentClass);
      fd.append("book_name", bookName.trim());
      fd.append("duration_sec", String(durationSec));
      fd.append("reference_text", referenceText.trim());
      fd.append("chapter_title", selectedChapter?.chapterTitle || (selectedChapter ? `Chapter ${selectedChapter.chapterNo}` : ""));
      fd.append("page_number", selectedChapter ? String(pageNumber) : "");

      const res = await fetch("/api/public/analyze-reading", { method: "POST", body: fd });
      if (!res.ok) {
        const eText = await res.text();
        let errData: any = {};
        try { errData = JSON.parse(eText); } catch {}
        const msg = errData.error || eText || "Analysis failed";
        console.error("[reading] analysis failed", res.status, msg);
        if (errData.fix) {
          toast.error(msg, { description: errData.fix });
        } else {
          toast.error(msg);
        }
        setBusy(false);
        setStatus("idle");
        return;
      }
      const data = (await res.json()) as { transcript: string; analysis: Analysis };

      // 3) Save session
      let studentId: string | null = null;
      if (session?.login_number) {
        const { data: stu } = await supabase
          .from("students")
          .select("id")
          .eq("login_number", session.login_number)
          .maybeSingle();
        studentId = stu?.id ?? null;
      }

      await supabase.from("reading_sessions").insert({
        student_id: studentId,
        student_name: session?.name || "Guest",
        student_class: studentClass,
        language,
        book_name: bookName.trim(),
        audio_path: path,
        duration_sec: durationSec,
        transcript: data.transcript,
        ai_analysis: data.analysis as never,
      });

      // 4) Signed URL for playback
      const { data: signed } = await supabase.storage
        .from("reading-audio")
        .createSignedUrl(path, 3600);

      setResult({ analysis: data.analysis, audioUrl: signed?.signedUrl || "" });
      setStatus("done");
      console.log("[reading] AI analysis complete");
      toast.success("Recording analyzed");
    } catch (e: any) {
      console.error("[reading] submit error", e);
      setStatus("idle");
      toast.error(e?.message || "Failed to analyze");
    } finally {
      setBusy(false);
    }
  }


  const mm = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const ss = String(elapsed % 60).padStart(2, "0");

  return (
    <div className="min-h-screen bg-background">
      <Toaster richColors position="top-center" />
      <header className="border-b border-border bg-card sticky top-0 z-10">
        <div className="mx-auto max-w-3xl px-5 py-3 flex items-center justify-between">
          <Link to="/student" className="inline-flex items-center gap-2 text-sm font-medium">
            <ArrowLeft className="size-4" /> Back
          </Link>
          <div className="font-display font-semibold flex items-center gap-2">
            <BookOpen className="size-5 text-primary" /> Reading practice
          </div>
          <Link
            to="/student/reading-practice"
            className="text-xs font-medium rounded-lg border border-border px-2.5 py-1.5 hover:bg-secondary"
          >
            Guided ✨
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 py-8">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]">
          <h1 className="font-display text-xl font-semibold">Read aloud from your book</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Pick your class and language, type the book name, then press the big mic and start reading.
          </p>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium">Class</label>
              <select
                value={studentClass}
                onChange={(e) => {
                  setStudentClass(e.target.value);
                  setSubject("");
                  setBookTitle("");
                  setChapterCode("");
                  setReferenceText("");
                }}
                disabled={recording || busy}
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              >
                <option value="">Select class…</option>
                {CLASSES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
                <option value="Class 11">Class 11</option>
                <option value="Class 12">Class 12</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">Language</label>
              <div className="mt-1 flex gap-2">
                {(["en", "hi"] as const).map((l) => (
                  <Button
                    type="button"
                    variant={language === l ? "default" : "outline"}
                    key={l}
                    onClick={() => changeLanguage(l)}
                    disabled={recording || busy}
                    className="flex-1"
                  >
                    {l === "en" ? "English" : "Hindi"}
                  </Button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">NCERT subject</label>
              <select
                value={subject}
                onChange={(event) => { setSubject(event.target.value); setBookTitle(""); setChapterCode(""); setReferenceText(""); }}
                disabled={recording || busy || !availableChapters.length}
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              >
                <option value="">Choose subject…</option>
                {subjects.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">NCERT book</label>
              <select
                value={bookTitle}
                onChange={(event) => { setBookTitle(event.target.value); setChapterCode(""); setReferenceText(""); }}
                disabled={recording || busy || !subject}
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              >
                <option value="">Choose book…</option>
                {books.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="text-sm font-medium">Chapter</label>
              <select
                value={chapterCode}
                onChange={(event) => {
                  const next = bookChapters.find((item) => item.code === event.target.value);
                  setChapterCode(event.target.value);
                  setPageNumber(1);
                  setReferenceText("");
                  if (next) setBookName(`${next.bookTitle} · Chapter ${next.chapterNo}`);
                }}
                disabled={recording || busy || !bookTitle}
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              >
                <option value="">Choose chapter…</option>
                {bookChapters.map((item) => <option key={item.code} value={item.code}>{item.chapterTitle?.trim() || `Chapter ${item.chapterNo}`} · {item.code}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="text-sm font-medium">Book name / reading label</label>
              <input
                value={bookName}
                onChange={(e) => setBookName(e.target.value)}
                disabled={recording || busy}
                placeholder="Choose an NCERT chapter above or enter a book name"
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            {selectedChapter && (
              <section className="sm:col-span-2 space-y-3 border-t border-border pt-4" aria-label="Selected NCERT page">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold">{selectedChapter.bookTitle} · Chapter {selectedChapter.chapterNo}</div>
                    <p className="text-xs text-muted-foreground">Select the printed page, then scan a photo of its text for accurate comparison.</p>
                  </div>
                  <div className="w-28">
                    <label htmlFor="reading-page-number" className="text-sm font-medium">Page no.</label>
                    <input
                      id="reading-page-number"
                      type="number"
                      min={1}
                      step={1}
                      value={pageNumber}
                      onChange={(event) => setPageNumber(Math.max(1, Number(event.target.value) || 1))}
                      disabled={recording || busy}
                      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="overflow-hidden rounded-lg border border-border bg-secondary">
                  <iframe
                    key={`${selectedChapter.code}-${pageNumber}`}
                    src={`/api/public/ncert-pdf?url=${encodeURIComponent(selectedChapter.pdf_url)}#page=${pageNumber}&toolbar=1&navpanes=0`}
                    title={`${selectedChapter.bookTitle}, chapter ${selectedChapter.chapterNo}, page ${pageNumber}`}
                    className="h-[430px] w-full bg-background"
                    loading="lazy"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" onClick={() => pagePhotoRef.current?.click()} disabled={ocrBusy || recording || busy}>
                    {ocrBusy ? <Loader2 className="animate-spin" /> : <Camera />}
                    {ocrBusy ? "Reading photo…" : "Scan page photo"}
                  </Button>
                  <Button type="button" variant="ghost" asChild>
                    <a href={`${selectedChapter.pdf_url}#page=${pageNumber}`} target="_blank" rel="noreferrer">
                      <ExternalLink /> Open PDF
                    </a>
                  </Button>
                  <input
                    ref={pagePhotoRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(event) => void readPagePhoto(event.target.files?.[0])}
                  />
                </div>
                <label htmlFor="reading-reference-text" className="text-sm font-medium">Page text for AI checking</label>
                <textarea
                  id="reading-reference-text"
                  value={referenceText}
                  onChange={(event) => setReferenceText(event.target.value)}
                  disabled={recording || busy}
                  maxLength={12000}
                  rows={5}
                  placeholder="Scan the page photo or type/paste the passage you will read aloud. Check any text recognition mistakes here."
                  className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
                <div className="flex items-center gap-2 text-xs text-muted-foreground"><ScanText className="size-4" />{referenceText.trim() ? `${referenceText.trim().split(/\s+/).length} words ready for comparison` : "A photo or pasted passage helps the AI check skipped and changed words."}</div>
              </section>
            )}
          </div>

          <div className="mt-8 flex flex-col items-center">
            <button
              onClick={recording ? stopAndSubmit : start}
              disabled={busy}
              className={`size-32 rounded-full grid place-items-center text-white text-lg font-semibold shadow-xl transition-transform active:scale-95 ${
                recording
                  ? "bg-red-600 animate-pulse"
                  : "bg-gradient-to-br from-primary to-primary/70"
              } disabled:opacity-60`}
            >
              {busy ? (
                <Loader2 className="size-10 animate-spin" />
              ) : recording ? (
                <Square className="size-10" />
              ) : (
                <Mic className="size-12" />
              )}
            </button>
            <div className="mt-4 font-mono text-3xl tabular-nums font-semibold">
              {mm}:{ss}
              <span className="text-sm text-muted-foreground font-normal"> / 10:00</span>
            </div>
            <div className="mt-2 w-full max-w-xs h-1.5 rounded-full bg-secondary overflow-hidden">
              <div
                className={`h-full transition-all ${recording ? "bg-red-500" : "bg-primary"}`}
                style={{ width: `${Math.min(100, (elapsed / MAX_SEC) * 100)}%` }}
              />
            </div>
            <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium">
              <span
                className={`size-2 rounded-full ${
                  status === "recording"
                    ? "bg-red-500 animate-pulse"
                    : status === "processing" || status === "uploading"
                    ? "bg-amber-500 animate-pulse"
                    : status === "done"
                    ? "bg-emerald-500"
                    : "bg-muted-foreground/40"
                }`}
              />
              {status === "recording"
                ? "Recording"
                : status === "processing"
                ? "Processing"
                : status === "uploading"
                ? "Uploading"
                : status === "done"
                ? "AI Analysis Complete"
                : "Ready"}
            </div>
            <div className="text-xs text-muted-foreground mt-2 text-center px-4">
              {busy
                ? "Analyzing your reading…"
                : recording
                ? `Recording… tap to Stop & Submit (auto-stops at 10:00)`
                : "Tap the mic to Start Recording · max 10 minutes"}
            </div>

          </div>

        </div>

        {result && (
          <div className="mt-6 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold flex items-center gap-2">
                <Award className="size-5 text-primary" /> Your reading report
              </h2>
              <span className="text-3xl font-bold font-display text-primary">
                {result.analysis.overall_grade}
              </span>
            </div>

            {result.audioUrl && (
              <div className="mt-3">
                <audio controls src={result.audioUrl} className="w-full" />
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Stat label="Pronunciation" value={`${result.analysis.pronunciation_score}/10`} />
              <Stat label="Fluency" value={result.analysis.fluency} />
              <Stat label="Speed" value={`${result.analysis.reading_speed}`} sub={`${result.analysis.words_per_minute} wpm`} />
              <Stat label="Confidence" value={result.analysis.confidence} />
            </div>

            <p className="mt-4 text-sm">{result.analysis.summary}</p>

            {result.analysis.common_mistakes?.length > 0 && (
              <div className="mt-4">
                <div className="text-sm font-semibold">Common mistakes</div>
                <ul className="mt-1 list-disc pl-5 text-sm text-muted-foreground space-y-1">
                  {result.analysis.common_mistakes.map((m, i) => <li key={i}>{m}</li>)}
                </ul>
              </div>
            )}

            {result.analysis.improvement_tips?.length > 0 && (
              <div className="mt-4">
                <div className="text-sm font-semibold">Tips to improve</div>
                <ul className="mt-1 list-disc pl-5 text-sm text-muted-foreground space-y-1">
                  {result.analysis.improvement_tips.map((m, i) => <li key={i}>{m}</li>)}
                </ul>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-border bg-background p-3">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 font-display text-lg font-semibold">{value}</div>
      {sub && <div className="text-[11px] text-muted-foreground">{sub}</div>}
    </div>
  );
}
