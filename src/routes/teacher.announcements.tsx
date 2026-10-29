import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const ADMIN_SESSION_KEY = "admin_ok_v1";
async function adminRequest(payload: Record<string, unknown>) {
  const token = sessionStorage.getItem(ADMIN_SESSION_KEY);
  if (!token || token === "1") throw new Error("Admin session missing. Please log in again.");
  const { data, error } = await supabase.functions.invoke("announcements-admin", {
    body: payload,
    headers: { Authorization: `Bearer ${token}` },
  });
  if (error) throw new Error(data?.error || error.message);
  if (data?.error) throw new Error(data.error);
  return data;
}
import { toast } from "sonner";
import { Bell, CalendarDays, Eye, EyeOff, Image, Megaphone, Pencil, Plus, Save, Trash2, X } from "lucide-react";

export const Route = createFileRoute("/teacher/announcements")({
  component: AnnouncementsPage,
  head: () => ({ meta: [{ title: "Festival & Notice Manager — Vertex Junior Academy" }] }),
});

type Announcement = {
  id: string;
  title: string;
  body: string;
  kind: "notice" | "festival_banner";
  audience: "all" | "class";
  student_class: string | null;
  banner_color: string;
  starts_at: string | null;
  ends_at: string | null;
  is_published: boolean;
  created_at: string;
};

type Draft = {
  title: string;
  body: string;
  kind: "notice" | "festival_banner";
  audience: "all" | "class";
  student_class: string;
  banner_color: string;
  starts_at: string;
  ends_at: string;
  is_published: boolean;
};

const emptyDraft: Draft = {
  title: "",
  body: "",
  kind: "notice",
  audience: "all",
  student_class: "Class 1",
  banner_color: "indigo",
  starts_at: "",
  ends_at: "",
  is_published: false,
};

const classOptions = ["Nursery", "LKG", "UKG", "Class 1", "Class 2", "Class 3", "Class 4", "Class 5", "Class 6", "Class 7", "Class 8"];
const colorOptions = [
  { value: "indigo", label: "Indigo / Blue" },
  { value: "saffron", label: "Saffron / Orange" },
  { value: "green", label: "Green" },
  { value: "rose", label: "Rose" },
  { value: "violet", label: "Violet" },
];

function toLocalInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function toIso(value: string) {
  return value ? new Date(value).toISOString() : null;
}

function AnnouncementsPage() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>({ ...emptyDraft });
  const [showForm, setShowForm] = useState(false);

  async function loadItems() {
    setLoading(true);
    try {
      const result = await adminRequest({ action: "list" });
      setItems((result?.data || []) as Announcement[]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not load announcements";
      toast.error(message);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadItems(); }, []);

  function startNew() {
    setEditingId(null);
    setDraft({ ...emptyDraft });
    setShowForm(true);
  }

  function startEdit(item: Announcement) {
    setEditingId(item.id);
    setDraft({
      title: item.title,
      body: item.body || "",
      kind: item.kind,
      audience: item.audience,
      student_class: item.student_class || "Class 1",
      banner_color: item.banner_color || "indigo",
      starts_at: toLocalInput(item.starts_at),
      ends_at: toLocalInput(item.ends_at),
      is_published: item.is_published,
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.title.trim()) return toast.error("Title is required");
    if (draft.audience === "class" && !draft.student_class) return toast.error("Choose a class");
    if (draft.starts_at && draft.ends_at && new Date(draft.ends_at) <= new Date(draft.starts_at)) {
      return toast.error("End date must be after start date");
    }

    setSaving(true);
    const payload = {
      title: draft.title.trim(),
      body: draft.body.trim(),
      kind: draft.kind,
      audience: draft.audience,
      student_class: draft.audience === "class" ? draft.student_class : null,
      banner_color: draft.banner_color,
      starts_at: toIso(draft.starts_at),
      ends_at: toIso(draft.ends_at),
      is_published: draft.is_published,
    };
    try {
      await adminRequest(editingId
        ? { action: "update", id: editingId, record: payload }
        : { action: "create", record: payload });
    } catch (error) {
      setSaving(false);
      return toast.error(error instanceof Error ? error.message : "Could not save announcement");
    }
    setSaving(false);
    toast.success(editingId ? "Updated successfully" : "Created successfully");
    setShowForm(false);
    setEditingId(null);
    setDraft({ ...emptyDraft });
    await loadItems();
  }

  async function togglePublished(item: Announcement) {
    try {
      await adminRequest({ action: "update", id: item.id, record: { is_published: !item.is_published } });
      toast.success(item.is_published ? "Unpublished" : "Published");
      await loadItems();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not change publish status");
    }
  }

  async function remove(item: Announcement) {
    if (!window.confirm('Delete "' + item.title + '" permanently?')) return;
    try {
      await adminRequest({ action: "delete", id: item.id });
      toast.success("Deleted");
      await loadItems();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete announcement");
    }
  }

  const liveCount = items.filter((item) => item.is_published && (!item.starts_at || new Date(item.starts_at) <= new Date()) && (!item.ends_at || new Date(item.ends_at) >= new Date())).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-primary"><Megaphone className="size-4" /> SCHOOL COMMUNICATION</div>
          <h1 className="mt-2 font-display text-2xl font-bold sm:text-3xl">Festival & Notice Manager</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Create school notices and festival banners, set display dates, and choose who can see each announcement.</p>
        </div>
        <button onClick={startNew} className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"><Plus className="size-4" /> Create new</button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Total items</p><p className="mt-1 text-2xl font-bold">{items.length}</p></div>
        <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Published</p><p className="mt-1 text-2xl font-bold">{items.filter((item) => item.is_published).length}</p></div>
        <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Active now</p><p className="mt-1 text-2xl font-bold">{liveCount}</p></div>
      </div>

      {showForm && (
        <form onSubmit={save} className="space-y-5 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold">{editingId ? "Edit announcement" : "Create announcement"}</h2>
            <button type="button" onClick={() => setShowForm(false)} className="rounded-lg p-2 hover:bg-secondary" aria-label="Close form"><X className="size-4" /></button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1.5 text-sm font-medium">Type
              <select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as Draft["kind"] })} className="w-full rounded-lg border border-border bg-background px-3 py-2.5">
                <option value="notice">School notice</option><option value="festival_banner">Festival banner</option>
              </select>
            </label>
            <label className="space-y-1.5 text-sm font-medium">Title *
              <input required maxLength={140} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder={draft.kind === "festival_banner" ? "e.g. Happy Chhath Puja" : "e.g. Class 4 grammar test"} className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
            </label>
          </div>
          <label className="block space-y-1.5 text-sm font-medium">Message / details
            <textarea rows={3} maxLength={1500} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} placeholder="Write the notice details, date, time, or greeting…" className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2.5" />
          </label>
          {draft.kind === "festival_banner" && (
            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-1.5 text-sm font-medium">Banner colour
                <select value={draft.banner_color} onChange={(e) => setDraft({ ...draft, banner_color: e.target.value })} className="w-full rounded-lg border border-border bg-background px-3 py-2.5">{colorOptions.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select>
              </label>
              <div className="space-y-1.5 text-sm font-medium">Preview
                <div className={`rounded-xl p-4 text-white ${draft.banner_color === "saffron" ? "bg-gradient-to-r from-orange-600 to-amber-500" : draft.banner_color === "green" ? "bg-gradient-to-r from-emerald-700 to-green-500" : draft.banner_color === "rose" ? "bg-gradient-to-r from-rose-700 to-pink-500" : draft.banner_color === "violet" ? "bg-gradient-to-r from-violet-800 to-purple-500" : "bg-gradient-to-r from-indigo-900 to-blue-600"}`}>
                  <div className="text-xs font-semibold uppercase tracking-widest">Vertex Junior Academy</div><div className="mt-2 text-xl font-bold">{draft.title || "Festival title"}</div><p className="mt-1 text-sm opacity-90">{draft.body || "Your festival message appears here."}</p>
                </div>
              </div>
            </div>
          )}
          <div className="grid gap-4 md:grid-cols-3">
            <label className="space-y-1.5 text-sm font-medium">Show to
              <select value={draft.audience} onChange={(e) => setDraft({ ...draft, audience: e.target.value as Draft["audience"] })} className="w-full rounded-lg border border-border bg-background px-3 py-2.5"><option value="all">Everyone</option><option value="class">Specific class</option></select>
            </label>
            {draft.audience === "class" && <label className="space-y-1.5 text-sm font-medium">Class
              <select value={draft.student_class} onChange={(e) => setDraft({ ...draft, student_class: e.target.value })} className="w-full rounded-lg border border-border bg-background px-3 py-2.5">{classOptions.map((c) => <option key={c}>{c}</option>)}</select>
            </label>}
            <label className="space-y-1.5 text-sm font-medium">Start date/time
              <input type="datetime-local" value={draft.starts_at} onChange={(e) => setDraft({ ...draft, starts_at: e.target.value })} className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
            </label>
            <label className="space-y-1.5 text-sm font-medium">End date/time
              <input type="datetime-local" value={draft.ends_at} onChange={(e) => setDraft({ ...draft, ends_at: e.target.value })} className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.is_published} onChange={(e) => setDraft({ ...draft, is_published: e.target.checked })} className="size-4 accent-primary" /> Publish immediately</label>
          <div className="flex flex-wrap gap-2">
            <button disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"><Save className="size-4" />{saving ? "Saving…" : "Save announcement"}</button>
            <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium hover:bg-secondary">Cancel</button>
          </div>
        </form>
      )}

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border p-4"><h2 className="font-display font-semibold">All announcements</h2><span className="text-xs text-muted-foreground">{items.length} item(s)</span></div>
        {loading ? <div className="p-8 text-center text-sm text-muted-foreground">Loading announcements…</div> : items.length === 0 ? (
          <div className="p-10 text-center"><div className="mx-auto grid size-12 place-items-center rounded-xl bg-secondary"><Bell className="size-5" /></div><h3 className="mt-3 font-semibold">No announcements yet</h3><p className="mt-1 text-sm text-muted-foreground">Create your first notice or festival banner. No sample content has been added.</p><button onClick={startNew} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"><Plus className="size-4" /> Create announcement</button></div>
        ) : <div className="divide-y divide-border">{items.map((item) => {
          const active = item.is_published && (!item.starts_at || new Date(item.starts_at) <= new Date()) && (!item.ends_at || new Date(item.ends_at) >= new Date());
          return <article key={item.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <div className={`grid size-11 shrink-0 place-items-center rounded-xl ${item.kind === "festival_banner" ? "bg-amber-500/10 text-amber-600" : "bg-primary/10 text-primary"}`}>{item.kind === "festival_banner" ? <Image className="size-5" /> : <CalendarDays className="size-5" />}</div>
            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{item.title}</h3><span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${active ? "bg-emerald-500/10 text-emerald-700" : item.is_published ? "bg-amber-500/10 text-amber-700" : "bg-secondary text-muted-foreground"}`}>{active ? "ACTIVE" : item.is_published ? "SCHEDULED / ENDED" : "DRAFT"}</span><span className="rounded-full bg-secondary px-2 py-0.5 text-[10px]">{item.kind === "festival_banner" ? "FESTIVAL BANNER" : "NOTICE"}</span></div><p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{item.body || "No extra details"}</p><p className="mt-1 text-xs text-muted-foreground">{item.audience === "all" ? "Everyone" : item.student_class} · {item.starts_at ? new Date(item.starts_at).toLocaleString() : "Start: immediately"}{item.ends_at ? " – " + new Date(item.ends_at).toLocaleString() : " · No end date"}</p></div>
            <div className="flex shrink-0 gap-1"><button title={item.is_published ? "Unpublish" : "Publish"} onClick={() => void togglePublished(item)} className="rounded-lg border border-border p-2 hover:bg-secondary" aria-label={item.is_published ? "Unpublish" : "Publish"}>{item.is_published ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button><button title="Edit" onClick={() => startEdit(item)} className="rounded-lg border border-border p-2 hover:bg-secondary" aria-label="Edit"><Pencil className="size-4" /></button><button title="Delete" onClick={() => void remove(item)} className="rounded-lg border border-border p-2 text-destructive hover:bg-destructive/10" aria-label="Delete"><Trash2 className="size-4" /></button></div>
          </article>;
        })}</div>}
      </section>
      <p className="text-xs text-muted-foreground">Scheduled items appear only between their start and end times. Leave dates blank for immediate / ongoing display. No AI API or paid service is used.</p>
    </div>
  );
}
