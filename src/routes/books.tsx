import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowDownToLine, BookOpen, ExternalLink, FileText, GraduationCap, Search, X } from "lucide-react";
import { site } from "@/content/site";
import subjectIndex from "@/data/ncert-subject-index.json";

type BookPdf = {
  board: string;
  class: string;
  subject: string;
  title: string;
  source_page: string;
  pdf_url: string;
  medium: "Hindi Medium" | "English Medium" | "Other";
};

function detectMedium(title: string, subject: string): BookPdf["medium"] {
  const value = `${title} ${subject}`.toLowerCase().replace(/[^a-z0-9\s]/g, " ");
  if (/\b(hindi|ganit|vigyan|vasant|durva|rimjhim|sarangi|bharat|itihas|bhugol|rajneeti|arthashastra|sanchayan|sparsh|kshitij|kritika|samakaleen|antaral|aroh|vitan|antra|bhaswati|shaswati|manika|manjari)\b/.test(value)) {
    return "Hindi Medium";
  }
  if (/\b(english|mathematics|maths|science|social science|history|geography|political science|economics|honeycomb|honeysuckle|marigold|blossom|first flight|footprints|flamingo|vistas|moments|beehive|w ज्य)\b/.test(value)) {
    return "English Medium";
  }
  return "Other";
}

const CATALOG_URL = "/data/vertex_ncert_pdf_catalog.csv";

function parseCsv(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '"' && quoted && input[i + 1] === '"') {
      cell += '"'; i++;
    } else if (ch === '"') {
      quoted = !quoted;
    } else if (ch === "," && !quoted) {
      row.push(cell); cell = "";
    } else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && input[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function readCatalog(csv: string): BookPdf[] {
  const rows = parseCsv(csv.replace(/^\uFEFF/, ""));
  if (!rows.length) return [];
  const headers = rows[0].map((x) => x.trim().toLowerCase());
  const index = (name: string) => headers.indexOf(name);
  return rows.slice(1).map((r) => ({
    board: r[index("board")] || "NCERT",
    class: r[index("class")] || "",
    subject: r[index("subject")] || "Other",
    title: r[index("title")] || "NCERT PDF",
    source_page: r[index("source_page")] || "",
    pdf_url: r[index("pdf_url")] || "",
    medium: detectMedium(r[index("title")] || "", r[index("subject")] || ""),
  })).filter((x) => /^https:\/\//i.test(x.pdf_url));
}

export const Route = createFileRoute("/books")({
  component: BooksHub,
  head: () => ({
    meta: [
      { title: "NCERT Books PDF Class 1–12: Read Online & Download | Vertex Junior Academy" },
      { name: "description", content: "Find NCERT textbook PDFs by class and subject. Read available books online or open the original PDF for download at Vertex Junior Academy." },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { property: "og:title", content: "NCERT Books PDF | Vertex Junior Academy" },
      { property: "og:description", content: "Browse NCERT PDF links by class and subject. Read online or download from the original source." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${site.domain}/books` },
      { property: "og:site_name", content: site.name },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "NCERT Books PDF Class 1–12 | Hindi & English Medium" },
      { name: "twitter:description", content: "Search NCERT books by class, subject and medium. Read PDFs online or open the source PDF." },
    ],
    links: [{ rel: "canonical", href: `${site.domain}/books` }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "NCERT Books PDF Class 1–12",
          description: "Browse NCERT textbook PDF links by class, subject and Hindi or English medium. Read online or open the original PDF.",
          url: `${site.domain}/books`,
          inLanguage: ["hi", "en"],
          isPartOf: { "@type": "WebSite", name: site.name, url: `${site.domain}/` },
          publisher: { "@type": "Organization", name: site.name, url: `${site.domain}/` },
          about: [
            { "@type": "Thing", name: "NCERT textbooks" },
            { "@type": "Thing", name: "Hindi medium books" },
            { "@type": "Thing", name: "English medium books" },
          ],
          breadcrumb: {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: `${site.domain}/` },
              { "@type": "ListItem", position: 2, name: "NCERT Books", item: `${site.domain}/books` },
            ],
          },
        }),
      },
    ],
  }),
});

function BooksHub() {
  const [books, setBooks] = useState<BookPdf[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [mediumFilter, setMediumFilter] = useState("all");
  const [selected, setSelected] = useState<BookPdf | null>(null);

  useEffect(() => {
    let active = true;
    fetch(CATALOG_URL)
      .then((r) => {
        if (!r.ok) throw new Error("Catalog file is not installed yet.");
        return r.text();
      })
      .then((csv) => {
        if (active) setBooks(readCatalog(csv));
      })
      .catch((e) => { if (active) setError(e.message || "Could not load the book list."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const subjects = useMemo(() =>
    [...new Set(books.filter((b) => classFilter === "all" || b.class === classFilter).map((b) => b.subject).filter(Boolean))].sort(),
    [books, classFilter],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books.filter((b) =>
      (classFilter === "all" || b.class === classFilter) &&
      (subjectFilter === "all" || b.subject === subjectFilter) &&
      (mediumFilter === "all" || (mediumFilter === "both" ? true : b.medium === mediumFilter)) &&
      (!q || `${b.title} ${b.subject} ${b.class} ${b.board} ${b.medium}`.toLowerCase().includes(q)),
    );
  }, [books, query, classFilter, subjectFilter, mediumFilter]);

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-background/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <a href="/" className="flex items-center gap-2 font-semibold"><GraduationCap className="size-6 text-primary" />{site.name}</a>
          <a href="/" className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-secondary">Home</a>
        </div>
      </header>

      <section className="border-b border-border bg-gradient-to-br from-primary/10 via-background to-background">
        <div className="mx-auto max-w-7xl px-5 py-12 md:py-16">
          <div className="flex items-center gap-2 text-sm font-semibold text-primary"><BookOpen className="size-4" /> NCERT DIGITAL LIBRARY</div>
          <h1 className="mt-3 max-w-3xl font-display text-4xl font-bold tracking-tight sm:text-5xl">NCERT Books PDF</h1>
          <p className="mt-4 max-w-2xl leading-7 text-muted-foreground">Choose a class and subject, find a textbook, read the PDF online where supported, or open the original PDF to download it.</p>
          <div className="mt-6 flex flex-wrap gap-2 text-xs font-medium">
            <span className="rounded-full border border-border bg-card px-3 py-2">Class-wise library</span>
            <span className="rounded-full border border-border bg-card px-3 py-2">Online PDF reader</span>
            <span className="rounded-full border border-border bg-card px-3 py-2">Direct source links</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pt-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="text-xl font-semibold">Browse NCERT Books by Class</h2><p className="mt-1 text-sm text-muted-foreground">Open a dedicated class page and explore available subjects.</p></div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-12">
          {subjectIndex.map((item) => <a key={item.class} href={`/books/class/${item.class}`} className="rounded-xl border border-border bg-card px-3 py-3 text-center text-sm font-semibold transition hover:border-primary/50 hover:bg-primary/5">Class {item.class}</a>)}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-8">
        <div className="grid gap-3 rounded-2xl border border-border bg-card p-4 md:grid-cols-[minmax(220px,1fr)_150px_190px_190px]">
          <label className="relative block">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search book, subject..." className="h-11 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-primary/30" />
          </label>
          <select value={classFilter} onChange={(e) => { setClassFilter(e.target.value); setSubjectFilter("all"); }} className="h-11 rounded-xl border border-border bg-background px-3 text-sm">
            <option value="all">All classes</option>
            {Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={String(i + 1)}>Class {i + 1}</option>)}
            <option value="">Class not identified</option>
          </select>
          <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className="h-11 rounded-xl border border-border bg-background px-3 text-sm">
            <option value="all">All subjects</option>
            {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={mediumFilter} onChange={(e) => setMediumFilter(e.target.value)} className="h-11 rounded-xl border border-border bg-background px-3 text-sm" aria-label="Select book medium">
            <option value="all">All mediums</option>
            <option value="Hindi Medium">Hindi Medium</option>
            <option value="English Medium">English Medium</option>
            <option value="both">Both mediums</option>
          </select>
        </div>

        <div className="my-5 flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{loading ? "Loading catalog..." : `${filtered.length.toLocaleString()} PDF links found`}</p>
          {(query || classFilter !== "all" || subjectFilter !== "all" || mediumFilter !== "all") && <button onClick={() => { setQuery(""); setClassFilter("all"); setSubjectFilter("all"); setMediumFilter("all"); }} className="inline-flex items-center gap-1 text-sm text-primary"><X className="size-4" /> Clear filters</button>}
        </div>

        {loading ? <div className="rounded-2xl border border-border p-10 text-center text-muted-foreground">Loading NCERT library…</div> :
          error ? <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
            <FileText className="mx-auto size-9 text-muted-foreground" />
            <h2 className="mt-3 text-lg font-semibold">NCERT catalogue file is not connected yet</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted-foreground">The Books page is ready to read the CSV catalogue. Add the supplied catalogue file at <code>public/data/vertex_ncert_pdf_catalog.csv</code> in the GitHub repository, then redeploy.</p>
            <p className="mt-2 text-xs text-muted-foreground">No sample books are displayed.</p>
          </div> :
          filtered.length === 0 ? <div className="rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground">No matching books found.</div> :
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.slice(0, 120).map((book, i) => (
              <article key={book.pdf_url + i} className="flex min-w-0 flex-col rounded-2xl border border-border bg-card p-4 transition hover:border-primary/40 hover:shadow-md">
                <div className="flex items-start gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><FileText className="size-5" /></div>
                  <div className="min-w-0 flex-1">
                    <h2 className="line-clamp-2 font-semibold">{book.title}</h2>
                    <p className="mt-1 text-xs text-muted-foreground">{book.class ? `Class ${book.class}` : "Class not identified"} · {book.subject}</p>
                    <span className="mt-2 inline-flex rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-[11px] font-medium">{book.medium === "Other" ? "Medium not identified" : book.medium}</span>
                  </div>
                </div>
                <div className="mt-auto flex gap-2 pt-4">
                  <button onClick={() => setSelected(book)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"><BookOpen className="size-4" /> Read online</button>
                  <a href={book.pdf_url} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-lg border border-border px-3 py-2.5 text-sm font-semibold hover:bg-secondary" title="Open / download PDF"><ArrowDownToLine className="size-4" /><span className="sr-only">Download PDF</span></a>
                </div>
              </article>
            ))}
          </div>
        }
        {filtered.length > 120 && <p className="mt-5 text-center text-sm text-muted-foreground">Showing first 120 results. Refine your search to find more books.</p>}
        <p className="mt-8 text-xs leading-5 text-muted-foreground">PDF files are served by their original source websites. Availability, download behavior and online viewing depend on those websites. Vertex Junior Academy links to the source and does not claim ownership of third-party books.</p>
      </section>

      {selected && <div className="fixed inset-0 z-50 flex flex-col bg-black/80 p-2 sm:p-5" role="dialog" aria-modal="true" aria-label={selected.title}>
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 rounded-t-xl bg-card px-4 py-3">
          <div className="min-w-0"><h2 className="truncate font-semibold">{selected.title}</h2><p className="text-xs text-muted-foreground">{selected.class ? `Class ${selected.class}` : "NCERT"} · {selected.subject}</p></div>
          <div className="flex shrink-0 items-center gap-2">
            <a href={selected.pdf_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-xs font-semibold"><ExternalLink className="size-4" /> Open PDF</a>
            <button onClick={() => setSelected(null)} className="rounded-lg p-2 hover:bg-secondary" aria-label="Close reader"><X className="size-5" /></button>
          </div>
        </div>
        <iframe title={selected.title} src={selected.pdf_url} className="mx-auto min-h-0 w-full max-w-6xl flex-1 rounded-b-xl bg-white" />
      </div>}
    </main>
  );
}
