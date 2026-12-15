import { createFileRoute } from "@tanstack/react-router";
import { useState, useRef, useEffect } from "react";
import { toast } from "sonner";
import { jsPDF } from "jspdf";
import {
  Sparkles,
  Send,
  Image as ImageIcon,
  X,
  FileDown,
  Copy,
  Check,
  RefreshCw,
  FileText,
  HelpCircle,
  BookOpen,
  Calendar,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/teacher/ai")({
  component: TeacherAIPage,
});

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  image?: string;
  timestamp: string;
};

const QUICK_PROMPTS = [
  {
    icon: FileText,
    label: "Question Paper (MCQs)",
    prompt: "Create 15 MCQs for Class 8 Science (Chapter: Light & Reflection). Include 4 options (A, B, C, D) for each, along with marks and an Answer Key at the end.",
  },
  {
    icon: Calendar,
    label: "School Notice",
    prompt: "Draft an official school notice for an upcoming Parent-Teacher Meeting (PTM) this Saturday from 9:00 AM to 1:00 PM. Include instructions in both Hindi and English.",
  },
  {
    icon: BookOpen,
    label: "1-Week Lesson Plan",
    prompt: "Prepare a detailed 6-day lesson plan for Class 7 Mathematics (Topic: Integers and Fractions) covering daily learning objectives, teaching activities, and homework.",
  },
  {
    icon: HelpCircle,
    label: "Doubt Explanation",
    prompt: "Explain Newton's Three Laws of Motion with real-life daily examples in simple Hinglish so school students can easily understand.",
  },
];

function TeacherAIPage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "नमस्ते! मैं आपका **Teacher AI Copilot (Powered by NVIDIA AI)** हूँ।\n\nमैं आपकी कैसे मदद कर सकता हूँ?\n- 📝 किसी भी क्लास और विषय का **Question Paper & MCQs** बनाना\n- 📸 किताब या प्रश्न पत्र की **फ़ोटो को स्कैन** करके सवाल टाइप करना\n- 📄 **स्कूल नोटिस और लीव एप्लिकेशन** का ड्राफ्ट\n- 📚 **लेसन प्लान और स्टूडेंट फ़ीडबैक** तैयार करना\n\nनीचे दिए गए सुझाव चुनें या कोई भी निर्देश टाइप करें!",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const [input, setInput] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  function handleImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please upload a valid image (PNG or JPG).");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image size must be less than 5MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      setImage(event.target?.result as string);
      toast.success("Photo attached! Type instructions or send directly.");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  async function handleSend(customText?: string) {
    const textToSend = (customText || input).trim();
    if (!textToSend && !image) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      role: "user",
      content: textToSend || "Please analyze this attached photo.",
      image: image || undefined,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    const attachedImage = image;
    setImage(null);
    setLoading(true);

    try {
      const payload = {
        messages: newMessages.map((m) => ({ role: m.role, content: m.content })),
        image: attachedImage,
      };

      const res = await fetch("/api/public/teacher-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "Failed to get AI response.");
      }

      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: data.reply || "Done.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: any) {
      toast.error(err.message || "Failed to connect to AI server.");
    } finally {
      setLoading(false);
    }
  }

  function handleCopy(text: string, id: string) {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Copied to clipboard!");
    setTimeout(() => setCopiedId(null), 2000);
  }

  function handleExportPDF(text: string) {
    try {
      const doc = new jsPDF({ format: "a4", unit: "mm" });
      const pageHeight = 297;
      const margin = 12;
      const contentWidth = 210 - margin * 2;
      let cursorY = 38;

      const drawHeaderAndBorder = (d: jsPDF, pageNum: number) => {
        d.setDrawColor(190, 30, 45);
        d.setLineWidth(0.8);
        d.rect(margin, margin, contentWidth, pageHeight - margin * 2);

        d.setFont("helvetica", "bold");
        d.setFontSize(14);
        d.setTextColor(190, 30, 45);
        d.text("VERTEX JUNIOR ACADEMY", 105, 20, { align: "center" });

        d.setFontSize(9);
        d.setFont("helvetica", "normal");
        d.setTextColor(100, 100, 100);
        d.text("Teacher Academic Document • Generated with AI Copilot", 105, 26, { align: "center" });

        d.setDrawColor(230, 230, 230);
        d.setLineWidth(0.3);
        d.line(margin + 5, 30, 210 - margin - 5, 30);

        d.setFontSize(8);
        d.setTextColor(140, 140, 140);
        d.text(`Page ${pageNum}`, 105, 290, { align: "center" });
      };

      let currentPage = 1;
      drawHeaderAndBorder(doc, currentPage);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(30, 30, 30);

      const cleanText = text
        .replace(/(\*\*|__)/g, "")
        .replace(/^#+\s+/gm, "")
        .replace(/`/g, "");

      const lines = doc.splitTextToSize(cleanText, contentWidth - 10);
      const lineHeight = 5.5;

      for (let i = 0; i < lines.length; i++) {
        if (cursorY + lineHeight > pageHeight - margin - 15) {
          doc.addPage();
          currentPage++;
          drawHeaderAndBorder(doc, currentPage);
          doc.setFont("helvetica", "normal");
          doc.setFontSize(10);
          doc.setTextColor(30, 30, 30);
          cursorY = 38;
        }
        doc.text(lines[i], margin + 5, cursorY);
        cursorY += lineHeight;
      }

      doc.save(`VJA-AI-Document-${Date.now().toString().slice(-4)}.pdf`);
      toast.success("PDF downloaded successfully!");
    } catch (err: any) {
      toast.error("Failed to generate PDF: " + err.message);
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] max-w-6xl mx-auto p-4 md:p-6 gap-4">
      {/* Top Header */}
      <div className="flex items-center justify-between border-b pb-3">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shadow-sm">
            <Sparkles className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              Teacher AI Copilot
              <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 font-medium">
                NVIDIA NIM Active
              </span>
            </h1>
            <p className="text-xs text-muted-foreground">
              Question papers, Photo scanner, Notices, Lesson plans & PDF generator
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setMessages(messages.slice(0, 1));
            setImage(null);
            toast.info("Chat cleared.");
          }}
          className="gap-1 text-xs"
        >
          <RefreshCw className="size-3.5" />
          Clear Chat
        </Button>
      </div>

      {/* Quick Prompts Bar */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {QUICK_PROMPTS.map((qp, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleSend(qp.prompt)}
            disabled={loading}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
          >
            <qp.icon className="size-3.5 text-primary" />
            {qp.label}
          </button>
        ))}
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto space-y-4 rounded-xl border bg-muted/20 p-4">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
          >
            <div
              className={`max-w-[88%] md:max-w-[75%] rounded-2xl p-4 shadow-sm space-y-2.5 ${
                m.role === "user"
                  ? "bg-primary text-primary-foreground rounded-br-none"
                  : "bg-card border text-card-foreground rounded-bl-none"
              }`}
            >
              {/* Optional Attached Image */}
              {m.image && (
                <div className="rounded-lg overflow-hidden border bg-background/50 max-h-60">
                  <img src={m.image} alt="User attachment" className="w-full h-auto object-contain" />
                </div>
              )}

              {/* Message Content */}
              <div className="text-sm whitespace-pre-wrap leading-relaxed font-sans select-text">
                {m.content}
              </div>

              {/* Timestamp & Action Buttons */}
              <div
                className={`flex items-center justify-between gap-3 pt-2 text-[11px] border-t ${
                  m.role === "user"
                    ? "border-primary-foreground/20 text-primary-foreground/80"
                    : "border-border text-muted-foreground"
                }`}
              >
                <span>{m.timestamp}</span>

                {m.role === "assistant" && m.id !== "welcome" && (
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 hover:bg-muted"
                      onClick={() => handleCopy(m.content, m.id)}
                      title="Copy text"
                    >
                      {copiedId === m.id ? (
                        <Check className="size-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="size-3.5" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 hover:bg-muted"
                      onClick={() => handleExportPDF(m.content)}
                      title="Export as PDF"
                    >
                      <FileDown className="size-3.5 text-primary" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground bg-card border rounded-2xl p-3 w-fit">
            <Sparkles className="size-4 animate-spin text-primary" />
            <span>NVIDIA AI is thinking & writing...</span>
          </div>
        )}
        <div ref={chatBottomRef} />
      </div>

      {/* Input Box & Attachment */}
      <div className="space-y-2">
        {image && (
          <div className="flex items-center gap-2 bg-card border rounded-lg p-2 w-fit">
            <img src={image} alt="Preview" className="size-10 object-cover rounded" />
            <span className="text-xs text-muted-foreground">Photo attached</span>
            <button
              type="button"
              onClick={() => setImage(null)}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>
        )}

        <div className="flex items-end gap-2 bg-card border rounded-2xl p-2 shadow-sm focus-within:ring-2 focus-within:ring-primary/20">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleImageSelect}
          />

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => fileInputRef.current?.click()}
            className="shrink-0 text-muted-foreground hover:text-foreground rounded-xl"
            title="Attach photo of question or notes"
          >
            <ImageIcon className="size-5" />
          </Button>

          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Type your instruction (e.g. 'Class 6 Math 10 MCQs with answer key', 'Notice for Sports Day')..."
            rows={1}
            className="min-h-[44px] max-h-32 resize-none border-0 shadow-none focus-visible:ring-0 p-2.5 text-sm"
          />

          <Button
            type="button"
            onClick={() => handleSend()}
            disabled={loading || (!input.trim() && !image)}
            className="shrink-0 rounded-xl size-10 p-0"
          >
            <Send className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
