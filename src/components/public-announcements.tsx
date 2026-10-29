import { useEffect, useState } from "react";
import { Bell, CalendarDays, Megaphone } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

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
};

function classMatches(target: string | null, current: string) {
  const normalize = (v: string) => v.toLowerCase().replace(/^class\s*/, "").trim();
  return !!target && normalize(target) === normalize(current);
}

function bannerClass(color: string) {
  if (color === "saffron") return "bg-gradient-to-r from-orange-600 to-amber-500";
  if (color === "green") return "bg-gradient-to-r from-emerald-700 to-green-500";
  if (color === "rose") return "bg-gradient-to-r from-rose-700 to-pink-500";
  if (color === "violet") return "bg-gradient-to-r from-violet-800 to-purple-500";
  return "bg-gradient-to-r from-indigo-950 to-blue-700";
}

export function PublicAnnouncements({ studentClass }: { studentClass?: string }) {
  const [items, setItems] = useState<Announcement[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from("school_announcements")
        .select("id,title,body,kind,audience,student_class,banner_color,starts_at,ends_at")
        .eq("is_published", true)
        .or(`starts_at.is.null,starts_at.lte.${now}`)
        .order("created_at", { ascending: false });
      if (cancelled || error) return;
      const active = ((data || []) as Announcement[]).filter((item) => {
        if (item.ends_at && new Date(item.ends_at).getTime() < Date.now()) return false;
        if (item.audience === "all") return true;
        return !!studentClass && classMatches(item.student_class, studentClass);
      });
      setItems(active);
    }
    void load();
    const interval = window.setInterval(load, 60000);
    return () => { cancelled = true; window.clearInterval(interval); };
  }, [studentClass]);

  if (!items.length) return null;
  const banners = items.filter((item) => item.kind === "festival_banner");
  const notices = items.filter((item) => item.kind === "notice");

  return (
    <section className="mx-auto w-full max-w-6xl space-y-3 px-4 py-4 sm:px-6">
      {banners.map((item) => (
        <article key={item.id} className={`overflow-hidden rounded-2xl p-5 text-white shadow-sm sm:p-7 ${bannerClass(item.banner_color)}`}>
          <div className="flex items-start gap-3"><div className="rounded-xl bg-white/15 p-2"><Megaphone className="size-5" /></div><div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/80">Vertex Junior Academy</p><h2 className="mt-1 text-xl font-bold sm:text-2xl">{item.title}</h2>{item.body && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-white/90">{item.body}</p>}</div></div>
        </article>
      ))}
      {notices.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex items-center gap-2 border-b border-border px-4 py-3"><Bell className="size-4 text-primary" /><h2 className="font-display font-semibold">School Notices</h2></div>
          <div className="divide-y divide-border">
            {notices.map((item) => <article key={item.id} className="flex gap-3 p-4"><div className="mt-0.5 rounded-lg bg-primary/10 p-2 text-primary"><CalendarDays className="size-4" /></div><div className="min-w-0"><h3 className="font-semibold">{item.title}</h3>{item.body && <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{item.body}</p>}{item.audience === "class" && <p className="mt-2 text-xs font-medium text-primary">{item.student_class}</p>}</div></article>)}
          </div>
        </div>
      )}
    </section>
  );
}
