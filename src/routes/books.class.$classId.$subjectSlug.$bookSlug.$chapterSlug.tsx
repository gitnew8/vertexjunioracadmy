import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import subjectIndex from "@/data/ncert-subject-index.json";
import { site } from "@/content/site";

type Subject = { slug: string; label: string };
type ClassIndex = { class: string; subjects: Subject[] };
type Chapter = { subjectSlug: string; subjectLabel: string; bookSlug: string; bookTitle: string; chapterNo: number; chapterSlug: string; code: string; pdf_url: string; medium: string; chapterTitle?: string; chapterTitleSource?: string };
const classes = subjectIndex as ClassIndex[];

// Verified printed titles currently available for Class 1 English NCERT PDFs.
const verifiedChapterTitles: Record<string, string> = {
  ...Object.fromEntries(["Two Little Hands", "Greetings", "Picture Time", "The Cap-seller and the Monkeys", "A Farm", "Fun with Pictures", "The Food We Eat", "The Four Seasons", "Anandi’s Rainbow"].map((name, index) => [`mridang-aemr1:${index + 1}`, name])),
  ...Object.fromEntries(["Finding the Furry Cat!", "What is Long?", "Mango Treat", "Making 10", "How Many?", "Vegetable Farm", "Lina’s Family", "Fun with Numbers", "Utsav", "How do I Spend my Day?", "How Many Times?", "How Much Can We Spend?", "So Many Toys"].map((name, index) => [`joyful-mathematics-aejm1:${index + 1}`, name])),
};

function humanize(value: string) {
  return value.split("-").filter(Boolean).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

export const Route = createFileRoute("/books/class/$classId/$subjectSlug/$bookSlug/$chapterSlug")({
  component: ChapterLanding,
  head: ({ params }) => {
    const subject = classes.find((item) => item.class === params.classId)?.subjects.find((item) => item.slug === params.subjectSlug);
    const chapterNumber = Number(params.chapterSlug.replace("chapter-", ""));
    const bookName = humanize(params.bookSlug.replace(/-[a-z]{2,}\d+$/i, ""));
    const chapterTitle = verifiedChapterTitles[`${params.bookSlug}:${chapterNumber}`];
    const chapterLabel = chapterTitle ? `Chapter ${chapterNumber}: ${chapterTitle}` : `Chapter ${chapterNumber}`;
    const title = `NCERT Class ${params.classId} ${subject?.label || "Book"} ${bookName} ${chapterLabel} PDF`;
    const description = `Read ${chapterLabel} from NCERT Class ${params.classId} ${subject?.label || "textbook"} ${bookName}. Open or download the available chapter PDF on Vertex Junior Academy.`;
    const url = `${site.domain}/books/class/${params.classId}/${params.subjectSlug}/${params.bookSlug}/${params.chapterSlug}`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { name: "robots", content: subject && Number.isInteger(chapterNumber) && chapterNumber > 0 ? "index, follow" : "noindex, follow" },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary" },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [{
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "LearningResource",
          name: title,
          description,
          educationalLevel: `Class ${params.classId}`,
          learningResourceType: "Textbook chapter PDF",
          inLanguage: ["hi", "en"],
          isPartOf: { "@type": "Book", name: bookName },
          publisher: { "@type": "Organization", name: site.name, url: site.domain },
          url,
          breadcrumb: { "@type": "BreadcrumbList", itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: site.domain },
            { "@type": "ListItem", position: 2, name: "NCERT Books", item: `${site.domain}/books` },
            { "@type": "ListItem", position: 3, name: `Class ${params.classId}`, item: `${site.domain}/books/class/${params.classId}` },
            { "@type": "ListItem", position: 4, name: subject?.label || "Subject", item: `${site.domain}/books/class/${params.classId}/${params.subjectSlug}` },
            { "@type": "ListItem", position: 5, name: `Chapter ${chapterNumber}`, item: url },
          ] },
        }),
      }],
    };
  },
});

function ChapterLanding() {
  const { classId, subjectSlug, bookSlug, chapterSlug } = Route.useParams();
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [siblings, setSiblings] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const subject = classes.find((item) => item.class === classId)?.subjects.find((item) => item.slug === subjectSlug);
  const chapterNo = Number(chapterSlug.replace("chapter-", ""));

  useEffect(() => {
    let active = true;
    fetch(`/data/ncert-chapters-class-${classId}.json`)
      .then((response) => { if (!response.ok) throw new Error("Chapter index is unavailable."); return response.json() as Promise<Chapter[]>; })
      .then((items) => {
        if (!active) return;
        const sameBook = items.filter((item) => item.subjectSlug === subjectSlug && item.bookSlug === bookSlug).sort((a, b) => a.chapterNo - b.chapterNo);
        setSiblings(sameBook);
        setChapter(sameBook.find((item) => item.chapterSlug === chapterSlug) || null);
      })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load chapter."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId, subjectSlug, bookSlug, chapterSlug]);

  if (!subject) return <main className="mx-auto max-w-4xl px-5 py-16"><h1 className="text-3xl font-bold">Chapter not found</h1><a className="mt-4 inline-block text-primary underline" href="/books">Browse NCERT books</a></main>;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border"><div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4"><a href="/" className="font-semibold">{site.name}</a><a href={`/books/class/${classId}/${subjectSlug}`} className="text-sm text-primary hover:underline">All {subject.label} books</a></div></header>
      <section className="border-b border-border bg-gradient-to-br from-primary/10 via-background to-background"><div className="mx-auto max-w-5xl px-5 py-12"><p className="text-sm font-semibold uppercase tracking-wider text-primary">NCERT Digital Library · Class {classId}</p><h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">NCERT Class {classId} {subject.label} – {chapter?.chapterTitle ? `Chapter ${chapterNo}: ${chapter.chapterTitle}` : `Chapter ${chapterNo} PDF`}</h1><p className="mt-3 text-muted-foreground">{humanize(bookSlug.replace(/-[a-z]{2,}\d+$/i, ""))} · {chapter?.medium || "Hindi / English source edition"}</p><p className="mt-3 max-w-2xl leading-7 text-muted-foreground">Open or download the available NCERT chapter PDF. Where a printed chapter title has been verified, it is shown with the chapter number; other chapters retain their numbered catalogue label until their PDF contents are checked.</p></div></section>
      <section className="mx-auto max-w-5xl px-5 py-10">
        {loading ? <p className="py-8 text-muted-foreground">Loading chapter…</p> : error ? <p className="py-8 text-destructive">{error}</p> : !chapter ? <p className="py-8 text-muted-foreground">This chapter is not present in the current catalogue.</p> : <>
          <article className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <p className="text-sm text-muted-foreground">Class {classId} · {subject.label} · {chapter.bookTitle} · {chapter.medium} Medium</p>
            <h2 className="mt-2 text-2xl font-semibold">Chapter {chapter.chapterNo}{chapter.chapterTitle ? `: ${chapter.chapterTitle}` : ""}</h2>
            <p className="mt-2 text-sm text-muted-foreground">NCERT source code: {chapter.code}{chapter.chapterTitleSource ? ` · Title reference: ${chapter.chapterTitleSource}` : " · Printed title not yet verified"}.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a href={chapter.pdf_url} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">Open PDF in new tab</a>
              <a href={chapter.pdf_url} download className="inline-flex items-center justify-center rounded-xl border border-border px-5 py-3 text-sm font-semibold hover:bg-muted">Download PDF</a>
            </div>
          </article>
          <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-muted">
            <div className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3">
              <h2 className="font-semibold">Read Chapter Online</h2>
              <a href={chapter.pdf_url} target="_blank" rel="noreferrer" className="text-sm font-medium text-primary hover:underline">Open separately</a>
            </div>
            <iframe title={`NCERT Class ${classId} ${chapter.bookTitle} Chapter ${chapter.chapterNo} PDF`} src={chapter.pdf_url} className="h-[75vh] min-h-[560px] w-full bg-white" loading="lazy" />
            <p className="border-t border-border bg-card px-4 py-3 text-xs text-muted-foreground">If the PDF does not appear in this viewer, use “Open PDF in new tab” above. Some source servers block embedded viewing.</p>
          </div>
        </>}
        {siblings.length > 0 && <div className="mt-10"><h2 className="text-xl font-semibold">More chapters in {humanize(bookSlug.replace(/-[a-z]{2,}\d+$/i, ""))}</h2><div className="mt-4 grid gap-2 sm:grid-cols-2 md:grid-cols-3">{siblings.map((item) => <a key={item.chapterSlug} href={`/books/class/${classId}/${subjectSlug}/${bookSlug}/${item.chapterSlug}`} className={`rounded-xl border px-4 py-3 text-sm transition hover:border-primary/50 ${item.chapterSlug === chapterSlug ? "border-primary bg-primary/5 font-semibold" : "border-border bg-card"}`}>{item.chapterTitle ? `Chapter ${item.chapterNo}: ${item.chapterTitle}` : `Chapter ${item.chapterNo}`} · {item.medium}</a>)}</div></div>}
        <div className="mt-10 border-t border-border pt-6 flex flex-wrap gap-4"><a href={`/books/class/${classId}/${subjectSlug}`} className="text-sm text-primary hover:underline">← Back to {subject.label}</a><a href={`/books/class/${classId}`} className="text-sm text-primary hover:underline">All Class {classId} subjects</a><a href="/books" className="text-sm text-primary hover:underline">NCERT Books Library</a></div>
      </section>
    </main>
  );
}
