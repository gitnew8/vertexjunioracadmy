import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  FileQuestion,
  GraduationCap,
  LibraryBig,
  NotebookPen,
  ShieldCheck,
} from "lucide-react";
import { site } from "@/content/site";

const boards = [
  {
    id: "ncert",
    name: "NCERT",
    detail: "National Council of Educational Research and Training",
    description:
      "A central curriculum reference used by many CBSE-affiliated schools and learners across India.",
  },
  {
    id: "bihar",
    name: "Bihar Board",
    detail: "Bihar School Examination Board (BSEB)",
    description:
      "A dedicated pathway for Bihar state-board classes, textbooks and learning resources.",
  },
  {
    id: "rajasthan",
    name: "Rajasthan Board",
    detail: "Board of Secondary Education, Rajasthan (RBSE)",
    description:
      "A separate catalogue area for Rajasthan board learners and their class-wise curriculum.",
  },
  {
    id: "up",
    name: "UP Board",
    detail: "Uttar Pradesh Madhyamik Shiksha Parishad (UPMSP)",
    description:
      "A planned class-wise directory for Uttar Pradesh board study resources.",
  },
  {
    id: "mp",
    name: "MP Board",
    detail: "Board of Secondary Education, Madhya Pradesh (MPBSE)",
    description:
      "A dedicated space for Madhya Pradesh board books, notes and practice resources.",
  },
];

const resourceTypes = [
  {
    title: "Books and chapters",
    description:
      "Find a textbook by board, class and subject, then navigate its verified chapter list.",
    icon: BookOpen,
  },
  {
    title: "Chapter notes",
    description:
      "Read concise topic explanations, definitions and revision notes when published.",
    icon: NotebookPen,
  },
  {
    title: "Questions and answers",
    description:
      "Practise chapter-wise questions with clear answers and explanations.",
    icon: FileQuestion,
  },
  {
    title: "Online tests",
    description:
      "Attempt topic and chapter practice tests with results and progress feedback.",
    icon: ClipboardList,
  },
];

const classes = Array.from({ length: 12 }, (_, index) => index + 1);

export const Route = createFileRoute("/books")({
  component: BooksHub,
  head: () => ({
    meta: [
      {
        title:
          "NCERT & State Board Books, Notes, Questions and Online Tests | Vertex Junior Academy",
      },
      {
        name: "description",
        content:
          "Explore the planned class-wise learning directory at Vertex Junior Academy for NCERT, Bihar, Rajasthan, UP and MP boards. Find books, chapters, notes, questions and online tests as verified resources are published.",
      },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      {
        property: "og:title",
        content: "Books & Study Resources | Vertex Junior Academy",
      },
      {
        property: "og:description",
        content:
          "A class-wise learning directory for NCERT and five Indian school-board pathways, with books, chapter notes, questions and online tests.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${site.domain}/books` },
      { property: "og:site_name", content: site.name },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: `${site.domain}/books` }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Books and Study Resources",
          description:
            "A board-wise and class-wise directory for Indian school learning resources.",
          url: `${site.domain}/books`,
          isPartOf: { "@type": "WebSite", name: site.name, url: site.domain },
          about: boards.map((board) => ({
            "@type": "EducationalOrganization",
            name: board.name,
          })),
          breadcrumb: {
            "@type": "BreadcrumbList",
            itemListElement: [
              {
                "@type": "ListItem",
                position: 1,
                name: "Home",
                item: `${site.domain}/`,
              },
              {
                "@type": "ListItem",
                position: 2,
                name: "Books & Study Resources",
                item: `${site.domain}/books`,
              },
            ],
          },
        }),
      },
    ],
  }),
});

function BooksHub() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-background/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
          <a href="/" className="flex items-center gap-2 font-semibold">
            <GraduationCap className="size-6 text-primary" />
            <span>{site.name}</span>
          </a>
          <a
            href="/"
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-secondary"
          >
            Home
          </a>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              "radial-gradient(45% 70% at 15% 0%, color-mix(in oklab, var(--primary) 18%, transparent), transparent), radial-gradient(40% 60% at 90% 10%, color-mix(in oklab, var(--accent) 20%, transparent), transparent)",
          }}
        />
        <div className="relative mx-auto max-w-6xl px-5 py-16 md:py-24">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground">
              <ShieldCheck className="size-3.5 text-primary" />
              Board-wise learning directory
            </div>
            <h1 className="mt-6 font-display text-4xl font-bold leading-tight sm:text-5xl">
              School Books, Chapter Notes, Questions & Online Tests
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-8 text-muted-foreground sm:text-lg">
              Explore the Vertex Junior Academy learning directory for NCERT,
              Bihar, Rajasthan, Uttar Pradesh and Madhya Pradesh board pathways.
              The directory is organised for Classes 1 to 12 so learners can
              find the right board, class and subject as verified material is
              published.
            </p>
            <div className="mt-7 flex flex-wrap gap-2">
              <span className="rounded-full bg-secondary px-3 py-1.5 text-sm">5 board pathways</span>
              <span className="rounded-full bg-secondary px-3 py-1.5 text-sm">Classes 1–12</span>
              <span className="rounded-full bg-secondary px-3 py-1.5 text-sm">Hindi & English learning</span>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
            Choose your board
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold">
            Board-wise study resources
          </h2>
          <p className="mt-3 leading-7 text-muted-foreground">
            Select the curriculum you follow. Each board is kept separate so
            textbook editions, chapter names and subject coverage can be
            checked against the correct official source.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {boards.map((board) => (
            <article
              key={board.id}
              className="rounded-2xl border border-border bg-card p-5 shadow-sm"
            >
              <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <LibraryBig className="size-5" />
              </div>
              <h3 className="mt-4 text-xl font-semibold">{board.name}</h3>
              <p className="mt-1 text-xs font-medium text-muted-foreground">
                {board.detail}
              </p>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                {board.description}
              </p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {classes.map((classNo) => (
                  <span
                    key={classNo}
                    className="rounded-md border border-border px-2 py-1 text-xs text-muted-foreground"
                  >
                    Class {classNo}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-border bg-secondary/30">
        <div className="mx-auto max-w-6xl px-5 py-14">
          <h2 className="font-display text-3xl font-bold">
            What you will find in each subject
          </h2>
          <p className="mt-3 max-w-2xl leading-7 text-muted-foreground">
            The planned structure follows a simple path: board → class →
            subject → book → chapter. Learning material will be published only
            after its source, class and subject have been checked.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {resourceTypes.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="rounded-2xl border border-border bg-card p-5"
                >
                  <Icon className="size-6 text-primary" />
                  <h3 className="mt-4 font-semibold">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {item.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14">
        <div className="rounded-2xl border border-border bg-card p-6 md:p-8">
          <h2 className="font-display text-2xl font-bold">
            How to use this learning directory
          </h2>
          <ol className="mt-5 grid gap-4 md:grid-cols-3">
            {[
              ["1", "Choose the board", "Start with NCERT or your state board."],
              ["2", "Select class and subject", "Match the class and subject printed in your textbook."],
              ["3", "Open a published resource", "Use the book, chapter notes, practice questions or test when available."],
            ].map(([number, title, description]) => (
              <li key={number} className="flex gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                  {number}
                </span>
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    {description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-6 rounded-xl bg-secondary/70 p-4 text-sm leading-6 text-muted-foreground">
            <strong className="text-foreground">Content accuracy:</strong>{" "}
            This directory does not claim that every textbook or chapter is
            already available. New resources will appear here after the
            corresponding material has been added and checked.
          </p>
          <a
            href="/"
            className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
          >
            Return to Vertex Junior Academy <ArrowRight className="size-4" />
          </a>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-7 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} {site.name}</span>
          <span>Board-wise learning resources for Indian students</span>
        </div>
      </footer>
    </main>
  );
}
