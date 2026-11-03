import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Activity, Users, Calendar, Clock } from "lucide-react";

export const Route = createFileRoute("/teacher/live")({
  component: LivePage,
  head: () => ({ meta: [{ title: "Live Now — Student Visitors" }] }),
});

type Visit = {
  id: string;
  student_name: string;
  student_class: string | null;
  roll_number: string | null;
  login_number: string | null;
  visited_at: string;
  last_seen_at: string;
};

const ONLINE_MS = 2.5 * 60 * 1000;

function LivePage() {
  const [visits, setVisits] = useState<Visit[]>([]);
  const [day, setDay] = useState(() => new Date().toISOString().slice(0, 10));
  const [now, setNow] = useState(Date.now());

  async function load() {
    const start = new Date(day + "T00:00:00");
    const end = new Date(start.getTime() + 86400000);
    const { data } = await supabase
      .from("student_visits")
      .select("id,student_name,student_class,roll_number,login_number,visited_at,last_seen_at")
      .gte("visited_at", start.toISOString())
      .lt("visited_at", end.toISOString())
      .order("visited_at", { ascending: false })
      .limit(500);
    setVisits((data as Visit[]) || []);
    setNow(Date.now());
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [day]);

  const online = useMemo(
    () => {
      const seen = new Set<string>();
      return visits.filter((v) => {
        const k = v.login_number || v.student_name;
        if (seen.has(k) || now - new Date(v.last_seen_at).getTime() >= ONLINE_MS) return false;
        seen.add(k);
        return true;
      });
    },
    [visits, now],
  );
  const uniqueCount = new Set(visits.map((v) => v.login_number || v.student_name)).size;

  const fmtTime = (s: string) => new Date(s).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  const fmtDate = (s: string) => new Date(s).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-semibold flex items-center gap-2">
            <Activity className="size-6 text-primary" /> Live Now
          </h1>
          <p className="text-sm text-muted-foreground">Student portal visitors — name, roll, date & time</p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <Calendar className="size-4 text-muted-foreground" />
          <input type="date" value={day} onChange={(e) => setDay(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-1.5" />
        </label>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Online now" value={online.length} />
        <Stat label="Students visited" value={uniqueCount} />
        <Stat label="Total visits" value={visits.length} />
      </div>

      {online.length > 0 && (
        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="font-semibold mb-3 flex items-center gap-2"><Users className="size-4" /> Online right now</h2>
          <div className="flex flex-wrap gap-2">
            {online.map((v) => (
              <span key={v.id} className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-medium">
                <span className="size-1.5 rounded-full bg-primary animate-pulse" />
                {v.student_name} · Roll {v.roll_number || "-"}
              </span>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Class</th>
                <th className="px-4 py-3">Roll</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Last seen</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visits.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">No visits on this day</td></tr>
              )}
              {visits.map((v) => {
                const isOn = now - new Date(v.last_seen_at).getTime() < ONLINE_MS;
                return (
                  <tr key={v.id}>
                    <td className="px-4 py-3 font-medium">{v.student_name}</td>
                    <td className="px-4 py-3">{v.student_class || "-"}</td>
                    <td className="px-4 py-3">{v.roll_number || "-"}</td>
                    <td className="px-4 py-3">{fmtDate(v.visited_at)}</td>
                    <td className="px-4 py-3"><span className="inline-flex items-center gap-1"><Clock className="size-3" />{fmtTime(v.visited_at)}</span></td>
                    <td className="px-4 py-3">{fmtTime(v.last_seen_at)}</td>
                    <td className="px-4 py-3">
                      {isOn
                        ? <span className="rounded-full bg-primary/10 text-primary px-2 py-0.5 text-xs font-semibold">● Online</span>
                        : <span className="text-xs text-muted-foreground">Offline</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}
