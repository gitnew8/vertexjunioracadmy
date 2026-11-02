import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import subjectIndex from "@/data/ncert-subject-index.json";
import { site } from "@/content/site";

type Subject = { slug: string; label: string; sourceSubjects: string[] };
type ClassIndex = { class: string; subjects: Subject[] };
type Book = { class: string; subject: string; title: string; pdf_url: string; medium: string };
const classes = subjectIndex as ClassIndex[];
type CatalogBook = { subject: string; title: string; pdf_url: string };
type Chapter = { subjectSlug: string; subjectLabel: string; bookSlug: string; bookTitle: string; chapterNo: number; chapterSlug: string; code: string; pdf_url: string; medium: string; chapterTitle?: string; chapterTitleSource?: string };

function mediumFor(title: string, subject: string) {
  // NCERT catalogue book codes encode language in the second character:
  // e = English edition, h = Hindi edition (e.g. Aejm1 / Ahjm1).
  const code = title.match(/\b[a-z][eh][a-z]{2}\d+\s*$/i)?.[0]?.trim().toLowerCase();
  if (code) return code[1] === "h" ? "Hindi Medium" : "English Medium";

  const value = `${title} ${subject}`.toLowerCase();
  if (/hindi|ganit|vigyan|vasant|durva|rimjhim|sarangi|itihas|bhugol|rajneeti|arthashastra|sanchayan|sparsh|kshitij|kritika|aroh|vitan|antra/.test(value)) return "Hindi Medium";
  if (/english|mathematics|maths|science|history|geography|political science|economics|honeycomb|honeysuckle|marigold|first flight|footprints|flamingo|vistas|moments|beehive/.test(value)) return "English Medium";
  return "Medium not identified";
}


export const Route = createFileRoute("/books/class/$classId/$subjectSlug")({
  component: SubjectBooksLanding,
  head: ({ params }) => {
    const subject = classes.find((item) => item.class === params.classId)?.subjects.find((item) => item.slug === params.subjectSlug);
    const subjectName = subject?.label || "Subject";
    const title = `NCERT Class ${params.classId} ${subjectName} Books PDF | Hindi & English Medium`;
    const description = `Find NCERT Class ${params.classId} ${subjectName} textbook PDFs. Browse available books, check Hindi and English medium resources, and read PDFs online.`;
    const url = `${site.domain}/books/class/${params.classId}/${params.subjectSlug}`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { name: "robots", content: subject ? "index, follow" : "noindex, follow" },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary" },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [{
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: title,
          description,
          url,
          inLanguage: ["hi", "en"],
          isPartOf: { "@type": "WebSite", name: site.name, url: site.domain },
          breadcrumb: { "@type": "BreadcrumbList", itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: site.domain },
            { "@type": "ListItem", position: 2, name: "NCERT Books", item: `${site.domain}/books` },
            { "@type": "ListItem", position: 3, name: `Class ${params.classId}`, item: `${site.domain}/books/class/${params.classId}` },
            { "@type": "ListItem", position: 4, name: subjectName, item: url },
          ] },
        }),
      }],
    };
  },
});

function SubjectBooksLanding() {
  const { classId, subjectSlug } = Route.useParams();
  const subject = classes.find((item) => item.class === classId)?.subjects.find((item) => item.slug === subjectSlug);
  const [books, setBooks] = useState<Book[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedMedium, setSelectedMedium] = useState("All");

  useEffect(() => {
    if (!subject) { setLoading(false); return; }
    let active = true;
    Promise.all([
      fetch(`/data/ncert-class-${classId}.json`).then((response) => { if (!response.ok) throw new Error("NCERT book index could not be loaded."); return response.json() as Promise<CatalogBook[]>; }),
      fetch(`/data/ncert-chapters-class-${classId}.json`).then((response) => { if (!response.ok) throw new Error("NCERT chapter index could not be loaded."); return response.json() as Promise<Chapter[]>; }),
    ]).then(([items, chapterItems]) => {
      if (!active) return;
      setBooks(items.filter((item) => subject.sourceSubjects.includes(item.subject) && !item.pdf_url.includes("/chapters/") && /^https:\/\//i.test(item.pdf_url))
        .map((item) => ({ class: classId, subject: item.subject, title: item.title, pdf_url: item.pdf_url, medium: mediumFor(item.title, item.subject) })));
      setChapters(chapterItems.filter((item) => item.subjectSlug === subject.slug));
    }).catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load books."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId, subjectSlug, subject]);

  const visibleBooks = books.filter((book) => selectedMedium === "All" || book.medium === selectedMedium);
  const visibleChapters = chapters.filter((chapter) => selectedMedium === "All" || chapter.medium === (selectedMedium === "Hindi Medium" ? "Hindi" : "English"));

  const counts = useMemo(() => ({
    total: books.length,
    hindi: books.filter((book) => book.medium === "Hindi Medium").length,
    english: books.filter((book) => book.medium === "English Medium").length,
  }), [books]);

  if (!subject) return <main className="mx-auto max-w-4xl px-5 py-16"><h1 className="text-3xl font-bold">Subject not found</h1><a className="mt-4 inline-block text-primary underline" href="/books">Browse all NCERT books</a></main>;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4"><a href="/" className="font-semibold">{site.name}</a><a href={`/books/class/${classId}`} className="text-sm text-primary hover:underline">Class {classId} subjects</a></div></header>
      <section className="border-b border-border bg-gradient-to-br from-primary/10 via-background to-background"><div className="mx-auto max-w-6xl px-5 py-12 md:py-16"><p className="text-sm font-semibold uppercase tracking-wider text-primary">NCERT Digital Library · Class {classId}</p><h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">NCERT Class {classId} {subject.label} Books PDF</h1><p className="mt-4 max-w-2xl leading-7 text-muted-foreground">Browse available NCERT Class {classId} {subject.label} textbooks. Open the original PDF or read online where the source website supports embedded viewing. Book availability and medium labels are based on the current catalogue.</p><div className="mt-5 flex flex-wrap gap-2 text-sm"><span className="rounded-full border border-border bg-card px-3 py-2">{counts.total} books</span><span className="rounded-full border border-border bg-card px-3 py-2">{counts.hindi} Hindi medium matches</span><span className="rounded-full border border-border bg-card px-3 py-2">{counts.english} English medium matches</span></div></div></section>
      <section className="mx-auto max-w-6xl px-5 py-10"><h2 className="text-xl font-semibold">Available {subject.label} books</h2><div className="mt-4 flex flex-wrap gap-2" aria-label="Filter books by medium">{["All", "Hindi Medium", "English Medium"].map((medium) => <button key={medium} type="button" onClick={() => setSelectedMedium(medium)} aria-pressed={selectedMedium === medium} className={`rounded-full border px-4 py-2 text-sm font-medium transition ${selectedMedium === medium ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary/50"}`}>{medium}</button>)}</div>{loading ? <p className="py-10 text-center text-muted-foreground">Loading books…</p> : error ? <p className="py-10 text-center text-destructive">{error}</p> : visibleBooks.length === 0 ? <p className="py-10 text-center text-muted-foreground">No books match this medium filter.</p> : <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{visibleBooks.map((book, index) => <article key={book.pdf_url + index} className="flex flex-col rounded-2xl border border-border bg-card p-4"><h3 className="font-semibold">{book.title}</h3><p className="mt-2 text-xs text-muted-foreground">Class {book.class} · {book.subject}</p><p className="mt-2 text-xs font-medium text-primary">{book.medium}</p><a href={book.pdf_url} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center justify-center rounded-lg bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground">Read / Open PDF</a><a href={book.pdf_url} download className="mt-2 inline-flex items-center justify-center rounded-lg border border-border px-3 py-2.5 text-sm font-semibold hover:bg-muted">Download PDF</a></article>)}</div>}<div className="mt-10"><h2 className="text-xl font-semibold">Chapter-wise PDFs</h2><p className="mt-1 text-sm text-muted-foreground">Filter by medium and open a chapter PDF. Verified printed titles are shown where available; remaining titles are being checked against the chapter PDFs.</p>{visibleChapters.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">No chapter-wise PDFs are listed for this subject.</p> : <div className="mt-4 grid gap-4 md:grid-cols-2">{Object.values(visibleChapters.reduce<Record<string, { bookTitle: string; bookSlug: string; items: Chapter[] }>>((acc, chapter) => { const key = chapter.bookSlug; if (!acc[key]) acc[key] = { bookTitle: chapter.bookTitle, bookSlug: chapter.bookSlug, items: [] }; acc[key].items.push(chapter); return acc; }, {})).map((book) => <article key={book.bookSlug} className="rounded-2xl border border-border bg-card p-4"><h3 className="font-semibold">{book.bookTitle}</h3><div className="mt-3 flex flex-wrap gap-2">{book.items.sort((a,b)=>a.chapterNo-b.chapterNo).map((chapter) => <a key={chapter.chapterSlug} href={`/books/class/${classId}/${subjectSlug}/${book.bookSlug}/${chapter.chapterSlug}`} className="rounded-lg border border-border px-3 py-2 text-xs hover:border-primary/50 hover:bg-primary/5">{chapter.chapterTitle ? `Chapter ${chapter.chapterNo}: ${chapter.chapterTitle}` : `Chapter ${chapter.chapterNo}`} · {chapter.medium}</a>)}</div></article>)}</div>}</div><div className="mt-10 border-t border-border pt-6 flex flex-wrap gap-4"><a href={`/books/class/${classId}`} className="text-sm text-primary hover:underline">← All Class {classId} subjects</a><a href="/books" className="text-sm text-primary hover:underline">NCERT Books Library</a></div></section>
    </main>
  );
}
