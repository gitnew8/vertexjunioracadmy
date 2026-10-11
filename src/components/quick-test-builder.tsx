import { useMemo, useState, Component, type ReactNode, type ErrorInfo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Zap, Loader2, Clock, Calendar, AlertCircle } from "lucide-react";
import { useCurriculum } from "@/lib/custom-curriculum";
import { createQuickTest, specTitle } from "@/lib/quick-test";

function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function QuickTestBuilderContent() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { classes, subjectsFor, chaptersFor, topicsFor } = useCurriculum();

  const today = getLocalDateString();
  const [cls, setCls] = useState<string>("Class 5");
  const [subject, setSubject] = useState<string>("Maths");
  const [selChapters, setSelChapters] = useState<string[]>([]);
  const [selTopics, setSelTopics] = useState<string[]>([]);
  const [customChapter, setCustomChapter] = useState("");
  const [count, setCount] = useState(10);
  const [timeLimit, setTimeLimit] = useState<number>(15);
  const [scheduleMode, setScheduleMode] = useState<"now" | "later">("now");
  const [scheduleDate, setScheduleDate] = useState<string>(today);
  const [scheduleTime, setScheduleTime] = useState<string>("10:00");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [language, setLanguage] = useState<"en" | "hi" | "bilingual">("en");
  const [busy, setBusy] = useState(false);

  const subjects = useMemo(() => subjectsFor(cls), [cls, subjectsFor]);
  const chapters = useMemo(() => chaptersFor(cls, subject), [cls, subject, chaptersFor]);
  const topicGroups = useMemo(
    () => selChapters.map((ch) => ({ chapter: ch, topics: topicsFor(cls, subject, ch) })),
    [cls, subject, selChapters, topicsFor],
  );

  function reset() {
    setSelChapters([]);
    setSelTopics([]);
  }

  function pickClass(next: string) {
    setCls(next);
    const subs = subjectsFor(next);
    setSubject(subs.includes(subject) ? subject : subs[0] || "");
    reset();
  }

  function pickSubject(next: string) {
    setSubject(next);
    reset();
  }

  function toggleChapter(ch: string) {
    if (selChapters.includes(ch)) {
      setSelChapters(selChapters.filter((c) => c !== ch));
      const drop = new Set(topicsFor(cls, subject, ch).map((t) => `${ch}::${t}`));
      setSelTopics(selTopics.filter((t) => !drop.has(t)));
    } else {
      setSelChapters([...selChapters, ch]);
    }
  }

  function toggleTopic(key: string) {
    setSelTopics(selTopics.includes(key) ? selTopics.filter((t) => t !== key) : [...selTopics, key]);
  }

  const chapterList = [...selChapters, ...(customChapter.trim() ? [customChapter.trim()] : [])];
  const topicNames = selTopics.map((key) => key.split("::")[1]).filter(Boolean);
  const chapterStr = chapterList.join(", ");
  const topicStr = topicNames.join(", ");

  async function generate() {
    if (!cls || !subject) {
      toast.error("Class aur subject chuniye");
      return;
    }

    let scheduledAt: string | null = null;
    if (scheduleMode === "later") {
      if (!scheduleDate || !scheduleTime) {
        toast.error("Schedule ke liye date aur time dono chuniye");
        return;
      }

      const parsedSchedule = new Date(`${scheduleDate}T${scheduleTime}:00+05:30`);
      if (Number.isNaN(parsedSchedule.getTime())) {
        toast.error("Valid schedule date aur time chuniye");
        return;
      }
      if (parsedSchedule.getTime() <= Date.now()) {
        toast.error("Scheduled date aur time future mein hona chahiye");
        return;
      }
      scheduledAt = parsedSchedule.toISOString();
    }

    setBusy(true);
    const toastId = toast.loading(scheduleMode === "later" ? "Scheduled test bana raha hai…" : "AI test bana raha hai…");
    try {
      const id = await createQuickTest({
        student_class: cls,
        subject,
        chapter: chapterStr || null,
        topic: topicStr || null,
        chapters: chapterList,
        topics: topicNames,
        count,
        difficulty,
        language,
        time_limit_min: timeLimit,
        scheduled_publish_at: scheduleMode === "later" ? scheduledAt : null,
        status: "draft",
      });

      toast.success(
        scheduleMode === "later" ? "Test schedule ho gaya!" : "Test ready!",
        { id: toastId },
      );
      await qc.invalidateQueries({ queryKey: ["tests"] });
      navigate({ to: "/teacher/tests/$id", params: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Test create nahi ho saka. Dobara try karein.";
      toast.error(message, { id: toastId });
    } finally {
      setBusy(false);
    }
  }

  const previewTitle = specTitle({
    student_class: cls,
    subject,
    chapter: chapterList.length > 2 ? `${chapterList.length} chapters` : chapterStr,
    topic: topicNames.length > 2 ? `${topicNames.length} topics` : topicStr || null,
  });

  return (
    <div className="rounded-2xl border border-border bg-card p-4 md:p-5">
      <div className="mb-1 flex items-center gap-2">
        <Zap className="size-5 text-amber-500" aria-hidden="true" />
        <h2 className="font-display text-lg font-semibold">1-Click Instant Test</h2>
      </div>
      <p className="mb-4 text-sm text-muted-foreground">
        Class → Subject chuniye, phir ek ya zyada chapters aur topics par ✓ lagaiye.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <Select label="Class" value={cls} onChange={pickClass} options={classes} />
        <Select label="Subject" value={subject} onChange={pickSubject} options={subjects} />
      </div>

      <div className="mt-3 rounded-xl border border-border p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Chapters ({selChapters.length} chune) — koi nahi = poora subject
          </span>
          {chapters.length > 0 && (
            <button
              type="button"
              className="text-xs text-primary hover:underline"
              onClick={() =>
                selChapters.length === chapters.length
                  ? reset()
                  : setSelChapters(chapters.map((chapter) => chapter.name))
              }
            >
              {selChapters.length === chapters.length ? "Sab hatao" : "Sab chuno"}
            </button>
          )}
        </div>
        <div className="grid max-h-56 gap-1.5 overflow-y-auto sm:grid-cols-2">
          {chapters.map((chapter) => (
            <label
              key={chapter.name}
              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-muted"
            >
              <input
                type="checkbox"
                checked={selChapters.includes(chapter.name)}
                onChange={() => toggleChapter(chapter.name)}
              />
              <span>{chapter.name}</span>
            </label>
          ))}
          {chapters.length === 0 && (
            <p className="text-xs text-muted-foreground">Is subject me chapters nahi hain.</p>
          )}
        </div>
      </div>

      {topicGroups.some((group) => group.topics.length > 0) && (
        <div className="mt-3 rounded-xl border border-border p-3">
          <span className="text-xs font-medium text-muted-foreground">
            Topics ({selTopics.length} chune) — koi nahi = chune gaye chapters ke sabhi topics
          </span>
          <div className="mt-2 max-h-64 space-y-2 overflow-y-auto">
            {topicGroups.filter((group) => group.topics.length > 0).map((group) => (
              <div key={group.chapter}>
                <p className="mb-1 text-xs font-semibold">{group.chapter}</p>
                <div className="flex flex-wrap gap-1.5">
                  {group.topics.map((topic) => {
                    const key = `${group.chapter}::${topic}`;
                    const selected = selTopics.includes(key);
                    return (
                      <button
                        type="button"
                        key={key}
                        onClick={() => toggleTopic(key)}
                        aria-pressed={selected}
                        className={`rounded-full border px-2.5 py-1 text-xs ${selected ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"}`}
                      >
                        {selected ? "✓ " : ""}{topic}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-medium">
          <span className="text-muted-foreground">Custom chapter (optional)</span>
          <input
            value={customChapter}
            onChange={(event) => setCustomChapter(event.target.value)}
            placeholder="School ki apni book ka chapter"
            className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-normal"
          />
        </label>
        <Select
          label="Question Count"
          value={String(count)}
          onChange={(value) => setCount(Number(value))}
          options={["5", "10", "15", "20", "25", "30"]}
        />
        <Select
          label="Test Duration (Min)"
          value={String(timeLimit)}
          onChange={(value) => setTimeLimit(Number(value))}
          options={["5", "10", "15", "20", "30", "45", "60"]}
          formatOption={(value) => `${value} min`}
        />
        <Select
          label="Difficulty"
          value={difficulty}
          onChange={(value) => setDifficulty(value as typeof difficulty)}
          options={["easy", "medium", "hard"]}
        />
        <Select
          label="Language"
          value={language}
          onChange={(value) => setLanguage(value as typeof language)}
          options={["en", "hi", "bilingual"]}
        />
      </div>

      <section className="mt-4 rounded-xl border border-border p-3" aria-labelledby="publish-timing-heading">
        <div className="mb-2 flex items-center gap-2">
          <Clock className="size-4 text-muted-foreground" aria-hidden="true" />
          <h3 id="publish-timing-heading" className="text-sm font-semibold">Publish Timing</h3>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <label
            className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${scheduleMode === "now" ? "border-primary bg-primary/5" : "border-border"}`}
          >
            <input
              type="radio"
              name="scheduleMode"
              value="now"
              checked={scheduleMode === "now"}
              onChange={() => setScheduleMode("now")}
            />
            <Zap className="size-4" aria-hidden="true" />
            <span>Instant Draft (Abhi)</span>
          </label>
          <label
            className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${scheduleMode === "later" ? "border-primary bg-primary/5" : "border-border"}`}
          >
            <input
              type="radio"
              name="scheduleMode"
              value="later"
              checked={scheduleMode === "later"}
              onChange={() => setScheduleMode("later")}
            />
            <Calendar className="size-4" aria-hidden="true" />
            <span>Schedule Date &amp; Time (Baad me)</span>
          </label>
        </div>

        {scheduleMode === "later" && (
          <div className="mt-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-medium">
                <span className="text-muted-foreground">Live Date</span>
                <input
                  type="date"
                  min={today}
                  value={scheduleDate}
                  onChange={(event) => setScheduleDate(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-normal"
                  required
                />
              </label>
              <label className="text-xs font-medium">
                <span className="text-muted-foreground">Live Time IST</span>
                <input
                  type="time"
                  value={scheduleTime}
                  onChange={(event) => setScheduleTime(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-normal"
                  required
                />
              </label>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Scheduled time par test live hoga.</p>
          </div>
        )}
      </section>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void generate()}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Zap className="size-4" aria-hidden="true" />
          )}
          {busy ? "Banaya ja raha hai…" : "Generate Test"}
        </button>
        <span className="truncate text-xs text-muted-foreground">{previewTitle}</span>
      </div>
    </div>
  );
}

export function QuickTestBuilder() {
  return (
    <QuickTestErrorBoundary>
      <QuickTestBuilderContent />
    </QuickTestErrorBoundary>
  );
}

type QuickTestErrorBoundaryState = {
  hasError: boolean;
  resetKey: number;
};

class QuickTestErrorBoundary extends Component<
  { children: ReactNode },
  QuickTestErrorBoundaryState
> {
  state: QuickTestErrorBoundaryState = { hasError: false, resetKey: 0 };

  static getDerivedStateFromError(): Partial<QuickTestErrorBoundaryState> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("QuickTestBuilder render error:", error, info.componentStack);
  }

  private handleReset = () => {
    this.setState((state) => ({
      hasError: false,
      resetKey: state.resetKey + 1,
    }));
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="rounded-2xl border border-border bg-card p-5"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="font-semibold">Test Builder temporarily unavailable</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Is section ko load karte waqt problem hui. Dobara try karein.
              </p>
              <button
                type="button"
                onClick={this.handleReset}
                className="mt-3 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                Try again
              </button>
            </div>
          </div>
        </div>
      );
    }

    return <div key={this.state.resetKey}>{this.props.children}</div>;
  }
}

function Select({
  label,
  value,
  onChange,
  options,
  placeholder,
  allLabel,
  allValue,
  disabled,
  formatOption,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  allLabel?: string;
  allValue?: string;
  disabled?: boolean;
  formatOption?: (value: string) => string;
}) {
  return (
    <label className="text-xs font-medium">
      <span className="text-muted-foreground">{label}</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-normal disabled:opacity-50"
      >
        {allLabel ? (
          <option value={allValue}>{allLabel}</option>
        ) : placeholder ? (
          <option value="">{placeholder}</option>
        ) : null}
        {options.map((option) => (
          <option key={option} value={option}>
            {formatOption ? formatOption(option) : option}
          </option>
        ))}
      </select>
    </label>
  );
}
