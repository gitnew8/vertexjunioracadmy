import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Code2, Eye, Copy, Download, Sparkles, RotateCcw, Monitor, Smartphone, Tablet, Loader2, ArrowLeftRight } from "lucide-react";
import { toast, Toaster } from "sonner";

export const Route = createFileRoute("/student/code-studio")({
  component: CodeStudioPage,
});

const STARTER_HTML = `<main class="card">
  <span class="eyebrow">VERTEX JUNIOR ACADEMY</span>
  <h1>Your next idea starts here.</h1>
  <p>Edit the HTML, CSS and JavaScript, then preview your work instantly.</p>
  <button id="hello">Try the interaction</button>
  <p id="message" aria-live="polite"></p>
</main>`;
const STARTER_CSS = `* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; font-family: Inter, system-ui, sans-serif; background: linear-gradient(135deg,#eff6ff,#f5f3ff); color: #172554; }
.card { width: min(100%, 620px); padding: clamp(24px,5vw,48px); border: 1px solid #dbeafe; border-radius: 28px; background: rgba(255,255,255,.94); box-shadow: 0 24px 80px #1e3a8a18; }
.eyebrow { color: #2563eb; font-size: 12px; font-weight: 800; letter-spacing: .16em; }
h1 { margin: 16px 0; font-size: clamp(30px,6vw,52px); line-height: 1.04; letter-spacing: -.04em; }
p { color: #475569; line-height: 1.7; }
button { border: 0; border-radius: 12px; padding: 13px 18px; color: white; background: #1d4ed8; font-weight: 700; cursor: pointer; }
button:hover { background: #1e40af; }`;
const STARTER_JS = `document.querySelector("#hello")?.addEventListener("click", () => {
  const message = document.querySelector("#message");
  if (message) message.textContent = "Great! Your code is running.";
});`;

type Tab = "html" | "css" | "js";
type Device = "desktop" | "tablet" | "mobile";

export function CodeStudioPage() {
  const [html, setHtml] = useState(STARTER_HTML);
  const [css, setCss] = useState(STARTER_CSS);
  const [js, setJs] = useState(STARTER_JS);
  const [tab, setTab] = useState<Tab>("html");
  const [device, setDevice] = useState<Device>("desktop");
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);
  const [showPreview, setShowPreview] = useState(true);
  const [projectName, setProjectName] = useState("my-project");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("vja-code-studio-v1");
      if (saved) {
        const data = JSON.parse(saved);
        if (typeof data.html === "string") setHtml(data.html);
        if (typeof data.css === "string") setCss(data.css);
        if (typeof data.js === "string") setJs(data.js);
        if (typeof data.projectName === "string") setProjectName(data.projectName);
      }
    } catch { /* Ignore invalid local drafts. */ }
  }, []);

  const source = useMemo(() => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(projectName || "Code Studio")}</title><style>${css}</style></head>
<body>${html}
<script>try { ${js} } catch (error) { document.body.insertAdjacentHTML("beforeend", '<pre style="color:#b91c1c;padding:12px">JavaScript error: ' + String(error) + '</pre>'); }</script>
</body></html>`, [html, css, js, projectName]);

  function saveDraft() {
    try {
      localStorage.setItem("vja-code-studio-v1", JSON.stringify({ html, css, js, projectName }));
      toast.success("Draft saved in this browser");
    } catch { toast.error("Could not save draft in this browser"); }
  }
  function download(name: string, text: string, type: string) {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  }
  function copy(text: string) {
    navigator.clipboard.writeText(text).then(() => toast.success("Copied to clipboard")).catch(() => toast.error("Clipboard access unavailable"));
  }
  async function generate() {
    const task = prompt.trim();
    if (!task) { toast.error("Describe what you want to build first"); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/public/ai-study-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_class: "General",
          subject: "Web development",
          mode: "code",
          language: "English",
          messages: [
            { role: "user", content: "Generate a complete working website for this request: " + task + "\\nReturn only valid JSON with exactly these string keys: html, css, js. No markdown fences. Keep each field as source code. Do not include external scripts or remote resources unless the request explicitly requires them." }
          ]
        })
      });
      if (!response.ok || !response.body) throw new Error(await response.text() || "AI request failed");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let full = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (!data || data === "[DONE]") continue;
          try {
            const chunk = JSON.parse(data);
            full += chunk.choices?.[0]?.delta?.content || "";
          } catch { /* Ignore non-JSON SSE lines. */ }
        }
      }
            let cleanJson = full.trim();
      // Extract the outermost JSON object with brace-depth matching (ignores
      // braces inside strings and any trailing AI commentary after the object).
      const startIdx = cleanJson.indexOf("{");
      if (startIdx !== -1) {
        let depth = 0, inStr = false, esc = false, endIdx = -1;
        for (let i = startIdx; i < cleanJson.length; i++) {
          const ch = cleanJson[i];
          if (esc) { esc = false; continue; }
          if (ch === "\\") { esc = true; continue; }
          if (ch === '"') { inStr = !inStr; continue; }
          if (inStr) continue;
          if (ch === "{") depth++;
          else if (ch === "}") { depth--; if (depth === 0) { endIdx = i; break; } }
        }
        if (endIdx !== -1) cleanJson = cleanJson.slice(startIdx, endIdx + 1);
      }
      const parsed = JSON.parse(cleanJson);

      if (typeof parsed.html !== "string" || typeof parsed.css !== "string" || typeof parsed.js !== "string") throw new Error("AI response did not contain html, css and js fields");
      setHtml(parsed.html); setCss(parsed.css); setJs(parsed.js); setTab("html"); setPreviewKey(k => k + 1);
      toast.success("Code generated — review it before publishing");
    } catch (error) {
      toast.error(error instanceof Error ? error.message.slice(0, 180) : "Could not generate code");
    } finally { setBusy(false); }
  }

  const activeCode = tab === "html" ? html : tab === "css" ? css : js;
  const setActiveCode = tab === "html" ? setHtml : tab === "css" ? setCss : setJs;

  return <div className="min-h-screen bg-slate-950 text-slate-100">
    <Toaster richColors position="top-right" />
    <header className="sticky top-0 z-20 border-b border-white/10 bg-slate-950/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-500/15 text-blue-300"><Code2 size={22}/></div><div><div className="font-bold tracking-tight">Code Studio</div><div className="text-xs text-slate-400">Vertex Junior Academy · HTML / CSS / JS</div></div></div>
        <div className="flex flex-wrap items-center gap-2">
          <input aria-label="Project name" value={projectName} onChange={e=>setProjectName(e.target.value)} className="w-32 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-blue-400 sm:w-40"/>
          <button onClick={saveDraft} className="rounded-lg border border-white/10 px-3 py-2 text-sm hover:bg-white/10">Save draft</button>
          <button onClick={()=>download((projectName||"project").replace(/[^a-z0-9-_]/gi,"-")+".html",source,"text/html;charset=utf-8")} className="flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold hover:bg-blue-500"><Download size={16}/> Export HTML</button>
        </div>
      </div>
    </header>
    <main className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6">
      <section className="mb-5 rounded-2xl border border-blue-400/20 bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-transparent p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2 font-semibold"><Sparkles size={18} className="text-blue-300"/> AI Code Generator</div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <textarea value={prompt} onChange={e=>setPrompt(e.target.value)} rows={2} placeholder="Example: Build a responsive student timetable page with a blue and gold theme…" className="min-h-14 flex-1 resize-y rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-sm outline-none placeholder:text-slate-500 focus:border-blue-400"/>
          <button onClick={generate} disabled={busy} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60">{busy ? <Loader2 className="animate-spin" size={18}/> : <Sparkles size={18}/>} {busy ? "Generating…" : "Generate code"}</button>
        </div>
        <p className="mt-2 text-xs text-slate-400">AI usage depends on the existing study-chat API and its available credits. Review generated code before using it in a live site.</p>
      </section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-slate-900 p-1">{(["html","css","js"] as Tab[]).map(t=><button key={t} onClick={()=>setTab(t)} className={`rounded-lg px-4 py-2 text-sm font-semibold uppercase ${tab===t?"bg-blue-600 text-white":"text-slate-400 hover:text-white"}`}>{t==="js"?"JavaScript":t}</button>)}</div>
        <div className="flex items-center gap-2">
          <button onClick={()=>setShowPreview(v=>!v)} className="rounded-lg border border-white/10 px-3 py-2 text-sm hover:bg-white/10"><ArrowLeftRight size={15} className="mr-2 inline"/>{showPreview?"Hide preview":"Show preview"}</button>
          <button onClick={()=>copy(activeCode)} className="rounded-lg border border-white/10 px-3 py-2 text-sm hover:bg-white/10"><Copy size={15} className="mr-1 inline"/> Copy code</button>
          <button onClick={()=>download(`${(projectName||"project").replace(/[^a-z0-9-_]/gi,"-")}.${tab==="js"?"js":tab}`,activeCode,"text/plain;charset=utf-8")} className="rounded-lg border border-white/10 px-3 py-2 text-sm hover:bg-white/10"><Download size={15} className="mr-1 inline"/> Download</button>
        </div>
      </div>
      <div className={`grid gap-4 ${showPreview?"xl:grid-cols-2":"grid-cols-1"}`}>
        <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#0b1220]">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3"><div className="flex items-center gap-2 text-sm font-semibold"><span className="h-2 w-2 rounded-full bg-emerald-400"/>{tab==="html"?"index.html":tab==="css"?"styles.css":"script.js"}</div><span className="text-xs text-slate-500">Editable source</span></div>
          <textarea spellCheck={false} aria-label={`${tab} code editor`} value={activeCode} onChange={e=>setActiveCode(e.target.value)} className="min-h-[480px] w-full resize-y bg-transparent p-4 font-mono text-[13px] leading-6 text-slate-200 outline-none sm:min-h-[620px]" />
        </section>
        {showPreview && <section className="overflow-hidden rounded-2xl border border-white/10 bg-white text-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-3"><div className="flex items-center gap-2 text-sm font-semibold"><Eye size={16}/> Live preview</div><div className="flex items-center gap-1">{([{id:"desktop",Icon:Monitor},{id:"tablet",Icon:Tablet},{id:"mobile",Icon:Smartphone}] as const).map(({id,Icon})=><button key={id} aria-label={id+" preview"} onClick={()=>setDevice(id)} className={`rounded-lg p-2 ${device===id?"bg-blue-100 text-blue-700":"text-slate-500 hover:bg-slate-200"}`}><Icon size={16}/></button>)}<button onClick={()=>setPreviewKey(k=>k+1)} title="Refresh preview" className="rounded-lg p-2 text-slate-500 hover:bg-slate-200"><RotateCcw size={15}/></button></div></div>
          <div className="flex min-h-[480px] justify-center overflow-auto bg-slate-100 p-2 sm:min-h-[620px] sm:p-4"><iframe key={previewKey} title="Code preview" sandbox="allow-scripts" srcDoc={source} className="min-h-[460px] w-full rounded-lg border border-slate-200 bg-white shadow-sm transition-all" style={{width:device==="mobile"?"375px":device==="tablet"?"768px":"100%", maxWidth:"100%"}} /></div>
        </section>}
      </div>
      <p className="mt-4 text-xs leading-5 text-slate-500">Safety: preview runs in a sandboxed frame, separate from the student dashboard. Do not paste passwords, API keys or private student information into generated code. Drafts are stored only in this browser. This workspace currently runs HTML/CSS/JavaScript; Python and server-side code need a separate runtime.</p>
    </main>
  </div>;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] || char));
}
