import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import subjectIndex from "@/data/ncert-subject-index.json";
import { site } from "@/content/site";

type Subject = { slug: string; label: string; sourceSubjects: string[] };
type ClassIndex = { class: string; subjects: Subject[] };
type Book = { class: string; subject: string; title: string; pdf_url: string; medium: string };
const classes = subjectIndex as ClassIndex[];
const CATALOG_URL = "/data/vertex_ncert_pdf_catalog.csv";

function parseCsv(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '"' && quoted && input[i + 1] === '"') { cell += '"'; i++; }
    else if (ch === '"') quoted = !quoted;
    else if (ch === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && input[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function mediumFor(title: string, subject: string) {
  const value = `${title} ${subject}`.toLowerCase();
  if (/hindi|ganit|vigyan|vasant|durva|rimjhim|sarangi|itihas|bhugol|rajneeti|arthashastra|sanchayan|sparsh|kshitij|kritika|aroh|vitan|antra/.test(value)) return "Hindi Medium";
  if (/english|mathematics|maths|science|history|geography|political science|economics|honeycomb|honeysuckle|marigold|first flight|footprints|flamingo|vistas|moments|beehive/.test(value)) return "English Medium";
  return "Medium not identified";
}

function readBooks(csv: string, classId: string, subject: Subject): Book[] {
  const rows = parseCsv(csv.replace(/^\uFEFF/, ""));
  if (!rows.length) return [];
  const headers = rows[0].map((value) => value.trim().toLowerCase());
  const get = (row: string[], name: string) => row[headers.indexOf(name)] || "";
  return rows.slice(1).map((row) => {
    const title = get(row, "title");
    const sourceSubject = get(row, "subject");
    return {
      class: get(row, "class"),
      subject: sourceSubject,
      title,
      pdf_url: get(row, "pdf_url"),
      medium: mediumFor(title, sourceSubject),
    };
  }).filter((book) => book.class === classId && subject.sourceSubjects.includes(book.subject) && /^https:\/\//i.test(book.pdf_url));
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!subject) { setLoading(false); return; }
    let active = true;
    fetch(CATALOG_URL).then((response) => {
      if (!response.ok) throw new Error("NCERT book catalogue could not be loaded.");
      return response.text();
    }).then((csv) => { if (active) setBooks(readBooks(csv, classId, subject)); })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load books."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId, subjectSlug, subject]);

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
      <section className="mx-auto max-w-6xl px-5 py-10"><h2 className="text-xl font-semibold">Available {subject.label} books</h2>{loading ? <p className="py-10 text-center text-muted-foreground">Loading books…</p> : error ? <p className="py-10 text-center text-destructive">{error}</p> : books.length === 0 ? <p className="py-10 text-center text-muted-foreground">No books are currently listed for this subject.</p> : <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{books.map((book, index) => <article key={book.pdf_url + index} className="flex flex-col rounded-2xl border border-border bg-card p-4"><h3 className="font-semibold">{book.title}</h3><p className="mt-2 text-xs text-muted-foreground">Class {book.class} · {book.subject}</p><p className="mt-2 text-xs font-medium text-primary">{book.medium}</p><a href={book.pdf_url} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center justify-center rounded-lg bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground">Open PDF</a></article>)}</div>}<div className="mt-10 border-t border-border pt-6 flex flex-wrap gap-4"><a href={`/books/class/${classId}`} className="text-sm text-primary hover:underline">← All Class {classId} subjects</a><a href="/books" className="text-sm text-primary hover:underline">NCERT Books Library</a></div></section>
    </main>
  );
}
