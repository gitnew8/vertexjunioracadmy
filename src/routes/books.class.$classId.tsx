import { createFileRoute } from "@tanstack/react-router";
import subjectIndex from "@/data/ncert-subject-index.json";
import { site } from "@/content/site";

type Subject = { slug: string; label: string; sourceSubjects: string[] };
type ClassIndex = { class: string; subjects: Subject[] };

const classes = subjectIndex as ClassIndex[];

export const Route = createFileRoute("/books/class/$classId")({
  component: ClassBooksLanding,
  head: ({ params }) => {
    const classData = classes.find((item) => item.class === params.classId);
    const title = classData
      ? `NCERT Class ${params.classId} Books PDF – All Subjects | Vertex Junior Academy`
      : "NCERT Class Books | Vertex Junior Academy";
    const description = classData
      ? `Browse NCERT Class ${params.classId} books by subject. Find Hindi and English medium textbook PDFs, read online and open original PDF links.`
      : "Browse NCERT textbooks by class and subject.";
    const url = `${site.domain}/books/class/${params.classId}`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { name: "robots", content: classData ? "index, follow" : "noindex, follow" },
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
            { "@type": "ListItem", position: 3, name: `Class ${params.classId}`, item: url },
          ] },
        }),
      }],
    };
  },
});

function ClassBooksLanding() {
  const { classId } = Route.useParams();
  const classData = classes.find((item) => item.class === classId);

  if (!classData) {
    return <main className="mx-auto max-w-4xl px-5 py-16"><h1 className="text-3xl font-bold">Class not found</h1><a className="mt-4 inline-block text-primary underline" href="/books">Browse all NCERT books</a></main>;
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4"><a href="/" className="font-semibold">{site.name}</a><a href="/books" className="text-sm text-primary hover:underline">All NCERT Books</a></div></header>
      <section className="border-b border-border bg-gradient-to-br from-primary/10 via-background to-background"><div className="mx-auto max-w-6xl px-5 py-12 md:py-16"><p className="text-sm font-semibold uppercase tracking-wider text-primary">NCERT Digital Library</p><h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">NCERT Class {classId} Books PDF</h1><p className="mt-4 max-w-2xl leading-7 text-muted-foreground">Explore Class {classId} textbooks by subject. Choose a subject to find available book PDFs, Hindi and English medium resources, and online reading links.</p><p className="mt-4 text-sm text-muted-foreground">{classData.subjects.length} subject collections</p></div></section>
      <section className="mx-auto max-w-6xl px-5 py-10"><h2 className="text-xl font-semibold">Choose a subject</h2><div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{classData.subjects.map((subject) => <a key={subject.slug} href={`/books/class/${classId}/${subject.slug}`} className="group rounded-2xl border border-border bg-card p-5 transition hover:border-primary/50 hover:shadow-md"><span className="text-xs font-medium uppercase tracking-wide text-primary">Class {classId}</span><h3 className="mt-2 font-semibold group-hover:text-primary">{subject.label}</h3><p className="mt-2 text-sm text-muted-foreground">View available {subject.label} books and PDF links</p></a>)}</div><div className="mt-10 border-t border-border pt-6"><a href="/books" className="text-sm font-medium text-primary hover:underline">← Back to NCERT Books Library</a></div></section>
    </main>
  );
}
