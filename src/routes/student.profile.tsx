import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Toaster, toast } from "sonner";
import {
  GraduationCap,
  ArrowLeft,
  Printer,
  QrCode,
  Share2,
  RotateCw,
  Award,
  Sparkles,
  ShieldCheck,
  Calendar,
  Phone,
  School,
  CheckCircle2,
  Copy,
} from "lucide-react";

const SESSION_KEY = "student_session_v2";

type Session = {
  name: string;
  student_class: string;
  roll_number: string;
  login_number: string;
};

type StudentDetails = {
  id: string;
  name: string;
  student_class: string;
  roll_number: string;
  login_number: string;
  created_at: string;
  status: string;
  course?: string | null;
};

export const Route = createFileRoute("/student/profile")({
  component: StudentProfilePage,
  head: () => ({
    meta: [
      { title: "Student ID Card & Profile | Vertex Junior Academy" },
      {
        name: "description",
        content: "Official Digital Student ID Card and Profile for Vertex Junior Academy students.",
      },
      { property: "og:title", content: "Student ID Card & Profile | Vertex Junior Academy" },
      {
        property: "og:description",
        content: "Official Digital Student ID Card and Profile with QR verification.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function StudentProfilePage() {
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(null);
  const [student, setStudent] = useState<StudentDetails | null>(null);
  const [stats, setStats] = useState({ totalTests: 0, totalReports: 0 });
  const [isFlipped, setIsFlipped] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) {
        navigate({ to: "/student" });
        return;
      }
      const s = JSON.parse(raw) as Session;
      setSession(s);

      // Fetch student details from Supabase
      supabase
        .from("students")
        .select("*")
        .eq("login_number", s.login_number)
        .maybeSingle()
        .then(({ data }) => {
          if (data) setStudent(data as StudentDetails);
        });

      // Fetch test count
      supabase
        .from("student_test_results")
        .select("id", { count: "exact", head: true })
        .eq("roll_number", s.roll_number).eq("student_class", s.student_class)
        .then(({ count }) => {
          setStats((prev) => ({ ...prev, totalTests: count || 0 }));
        });

      // Fetch reports count
      supabase
        .from("reports")
        .select("id", { count: "exact", head: true })
        .ilike("student_name", s.name)
        .then(({ count }) => {
          setStats((prev) => ({ ...prev, totalReports: count || 0 }));
        });
    } catch {
      navigate({ to: "/student" });
    }
  }, [navigate]);

  if (!session) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-950 text-slate-400">
        Loading Student ID Card…
      </div>
    );
  }

  const initials = session.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const qrData = encodeURIComponent(
    `VJA-VERIFIED|ID:${session.login_number}|NAME:${session.name}|CLASS:${session.student_class}|ROLL:${session.roll_number}`
  );
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${qrData}&color=0f4c81&bgcolor=ffffff`;

  function handlePrint() {
    window.print();
  }

  function handleShare() {
    if (!session) return;
    const text = `🎓 Vertex Junior Academy - Digital ID Card\nStudent: ${session.name}\nClass: ${session.student_class}\nRoll No: ${session.roll_number}\nStudent ID: ${session.login_number}`;
    if (navigator.share) {
      navigator.share({ title: "Student ID Card", text, url: window.location.href }).catch(() => {});
    } else {
      navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("ID Card details copied to clipboard!");
      setTimeout(() => setCopied(false), 2500);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 print:bg-white print:text-black">
      <Toaster richColors position="top-center" />

      {/* Top Navbar (Hidden on Print) */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/80 backdrop-blur-xl print:hidden">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
          <Link
            to="/student"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10 sm:text-sm"
          >
            <ArrowLeft className="size-4" /> Dashboard
          </Link>
          <div className="flex items-center gap-2 font-display text-sm font-bold sm:text-base">
            <GraduationCap className="size-5 text-amber-400" />
            <span>Official Student ID Card</span>
          </div>
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-lg shadow-blue-500/20 transition hover:opacity-90 active:scale-95 sm:text-sm"
          >
            <Printer className="size-4" /> Print ID
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Sub Header Notice */}
        <div className="mb-6 text-center print:hidden">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-medium text-amber-300">
            <Sparkles className="size-3.5" /> Tap on card or click button below to see Back Side
          </p>
        </div>

        {/* 3D Flip Card Container */}
        <div className="mx-auto flex max-w-md justify-center [perspective:1000px]">
          <div
            onClick={() => setIsFlipped(!isFlipped)}
            className={`relative h-[480px] w-full max-w-[340px] cursor-pointer transition-transform duration-700 [transform-style:preserve-3d] sm:h-[510px] sm:max-w-[360px] ${
              isFlipped ? "[transform:rotateY(180deg)]" : ""
            }`}
          >
            {/* FRONT SIDE */}
            <div className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-3xl border-2 border-amber-400/30 bg-gradient-to-b from-[#0B2545] via-[#133E68] to-[#0A192F] p-6 shadow-2xl shadow-blue-950/80 [backface-visibility:hidden] print:border-slate-800 print:shadow-none">
              {/* Subtle pattern overlay */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-10 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]"
              />

              {/* Card Header */}
              <div className="relative text-center">
                <div className="flex items-center justify-center gap-2">
                  <div className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 shadow-md">
                    <GraduationCap className="size-5" />
                  </div>
                  <div className="text-left">
                    <h2 className="font-display text-sm font-extrabold uppercase tracking-tight text-white sm:text-base">
                      Vertex Junior Academy
                    </h2>
                    <p className="text-[10px] font-semibold tracking-wider text-amber-300 uppercase">
                      Smart School & Coaching Platform
                    </p>
                  </div>
                </div>
                <div className="mt-2.5 inline-block rounded-full bg-amber-400/20 px-3 py-0.5 text-[10px] font-bold tracking-widest text-amber-200 uppercase">
                  Student Identity Card
                </div>
              </div>

              {/* Avatar + Name */}
              <div className="relative my-auto flex flex-col items-center text-center">
                <div className="relative mb-3">
                  <div className="grid size-24 place-items-center rounded-2xl bg-gradient-to-tr from-amber-400 via-amber-500 to-yellow-300 font-display text-3xl font-black text-slate-950 shadow-xl shadow-amber-500/25 ring-4 ring-white/10 sm:size-28 sm:text-4xl">
                    {initials}
                  </div>
                  <div className="absolute -bottom-1 -right-1 rounded-full bg-emerald-500 p-1 text-white shadow ring-2 ring-slate-900" title="Verified Student">
                    <CheckCircle2 className="size-4" />
                  </div>
                </div>

                <h3 className="font-display text-xl font-black tracking-tight text-white sm:text-2xl">
                  {session.name}
                </h3>
                <p className="text-xs font-medium text-slate-300">
                  Class <span className="font-bold text-amber-300">{session.student_class}</span> · Roll No.{" "}
                  <span className="font-bold text-amber-300">{session.roll_number}</span>
                </p>
              </div>

              {/* Details & QR Code Bar */}
              <div className="relative mt-2 flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-3 backdrop-blur-md">
                <div className="space-y-1 text-left">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-slate-400">Student ID</span>
                    <p className="font-mono text-sm font-extrabold text-amber-300 tracking-wider">
                      #{session.login_number}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-slate-400">Session</span>
                    <p className="text-xs font-bold text-white">2026 - 2027</p>
                  </div>
                </div>

                <div className="flex flex-col items-center">
                  <div className="overflow-hidden rounded-xl border border-white/20 bg-white p-1 shadow-md">
                    <img
                      src={qrUrl}
                      alt="Student Verification QR"
                      className="size-16 object-contain sm:size-18"
                      loading="eager"
                    />
                  </div>
                  <span className="mt-1 text-[9px] font-semibold text-slate-400">Scan to Verify</span>
                </div>
              </div>

              {/* Card Footer Bar */}
              <div className="relative mt-2 flex items-center justify-between border-t border-white/10 pt-2 text-[10px] text-slate-400">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="size-3.5 text-emerald-400" /> Official VJA Card
                </span>
                <span>Tap to Flip 🔄</span>
              </div>
            </div>

            {/* BACK SIDE */}
            <div className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-3xl border-2 border-slate-700 bg-gradient-to-b from-[#0F172A] via-[#1E293B] to-[#0F172A] p-6 shadow-2xl [backface-visibility:hidden] [transform:rotateY(180deg)] print:border-slate-800 print:shadow-none">
              {/* Back Header */}
              <div className="border-b border-white/10 pb-3 text-center">
                <div className="flex items-center justify-center gap-2 text-amber-400">
                  <School className="size-5" />
                  <span className="font-display text-sm font-bold uppercase tracking-wider text-white">
                    Vertex Junior Academy
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">Rules & Student Guidelines</p>
              </div>

              {/* Guidelines Body */}
              <div className="my-auto space-y-2.5 text-left text-xs text-slate-300">
                <div className="flex items-start gap-2">
                  <span className="font-bold text-amber-400">1.</span>
                  <p>यह पहचान पत्र केवल अधिकृत छात्र के लिए है और अहस्तांतरणीय (Non-transferable) है।</p>
                </div>
                <div className="flex items-start gap-2">
                  <span className="font-bold text-amber-400">2.</span>
                  <p>सभी टेस्ट, परीक्षा और लाइव क्लास में भाग लेते समय यह ID Number मान्य रहेगा।</p>
                </div>
                <div className="flex items-start gap-2">
                  <span className="font-bold text-amber-400">3.</span>
                  <p>इस कार्ड के QR कोड को स्कैन करके छात्र के रिज़ल्ट और उपस्थिति जाँची जा सकती है।</p>
                </div>
              </div>

              {/* Contact & Seal */}
              <div className="rounded-2xl border border-white/10 bg-white/5 p-3 text-left text-[11px] text-slate-300">
                <div className="flex items-center gap-2">
                  <Phone className="size-3.5 text-amber-400" />
                  <span>Helpline: +91 (Academy Support)</span>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <Calendar className="size-3.5 text-amber-400" />
                  <span>Academic Year: 2026-2027</span>
                </div>
              </div>

              {/* Signatures */}
              <div className="flex items-end justify-between border-t border-white/10 pt-3">
                <div className="text-left">
                  <div className="h-6 w-20 border-b border-dashed border-slate-500" />
                  <p className="mt-1 text-[10px] text-slate-400">Student Sign</p>
                </div>
                <div className="text-right">
                  <div className="font-display text-xs font-bold italic tracking-wider text-amber-300">
                    Vertex Academy
                  </div>
                  <p className="mt-1 text-[10px] text-slate-400">Authorized Signatory</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons Below Card (Hidden on Print) */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 print:hidden">
          <button
            onClick={() => setIsFlipped(!isFlipped)}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:bg-white/10 active:scale-95"
          >
            <RotateCw className="size-4 text-amber-400" /> Flip Card ({isFlipped ? "Front" : "Back"})
          </button>

          <button
            onClick={handleShare}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:bg-white/10 active:scale-95"
          >
            {copied ? <CheckCircle2 className="size-4 text-emerald-400" /> : <Share2 className="size-4 text-blue-400" />}
            {copied ? "Copied!" : "Share ID"}
          </button>

          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 rounded-2xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400 active:scale-95"
          >
            <Printer className="size-4" /> Print / Save PDF
          </button>
        </div>

        {/* Academic Passport / Summary Section (Hidden on Print) */}
        <div className="mt-10 rounded-3xl border border-white/10 bg-slate-900/60 p-5 backdrop-blur-xl sm:p-6 print:hidden">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-2">
              <Award className="size-5 text-amber-400" />
              <h3 className="font-display text-base font-extrabold text-white">Student Academic Passport</h3>
            </div>
            <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-400 border border-emerald-500/20">
              Active Member
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-white/5 bg-white/5 p-3.5 text-center">
              <span className="text-[11px] text-slate-400">Class Enrolled</span>
              <p className="mt-1 font-display text-lg font-extrabold text-white">Class {session.student_class}</p>
            </div>

            <div className="rounded-2xl border border-white/5 bg-white/5 p-3.5 text-center">
              <span className="text-[11px] text-slate-400">Roll Number</span>
              <p className="mt-1 font-display text-lg font-extrabold text-amber-300">#{session.roll_number}</p>
            </div>

            <div className="rounded-2xl border border-white/5 bg-white/5 p-3.5 text-center">
              <span className="text-[11px] text-slate-400">Tests Completed</span>
              <p className="mt-1 font-display text-lg font-extrabold text-emerald-400">{stats.totalTests}</p>
            </div>

            <div className="rounded-2xl border border-white/5 bg-white/5 p-3.5 text-center">
              <span className="text-[11px] text-slate-400">Reports Generated</span>
              <p className="mt-1 font-display text-lg font-extrabold text-blue-400">{stats.totalReports}</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
