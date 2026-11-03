import { supabase } from "@/integrations/supabase/client";

// Browser-only helpers: call from effects / event handlers.
const PACK = (id: string) => `vja_offline_test_${id}`;
const IDS = "vja_downloaded_test_ids";
const QUEUE = "vja_pending_submissions";

export type OfflinePack = { test: any; questions: any[]; studentId: string; savedAt: number };

function read<T>(k: string, d: T): T {
  try { return JSON.parse(localStorage.getItem(k) || "") as T; } catch { return d; }
}

export function getDownloadedIds(): string[] { return read<string[]>(IDS, []); }
export function getOfflinePack(id: string): OfflinePack | null { return read<OfflinePack | null>(PACK(id), null); }

export async function downloadTest(testId: string, studentId: string) {
  const [{ data: t, error: e1 }, { data: qs, error: e2 }] = await Promise.all([
    supabase.from("tests").select("*").eq("id", testId).maybeSingle(),
    supabase.from("test_questions").select("*").eq("test_id", testId).order("q_no"),
  ]);
  if (e1 || e2 || !t) throw new Error(e1?.message || e2?.message || "Test not found");
  localStorage.setItem(PACK(testId), JSON.stringify({ test: t, questions: qs || [], studentId, savedAt: Date.now() }));
  const ids = Array.from(new Set([...getDownloadedIds(), testId]));
  localStorage.setItem(IDS, JSON.stringify(ids));
  return ids;
}

export function getPending(): any[] { return read<any[]>(QUEUE, []); }

export function queueSubmission(payload: Record<string, unknown>) {
  const q = getPending().filter((p) => !(p.test_id === payload.test_id && p.student_id === payload.student_id));
  q.push(payload);
  localStorage.setItem(QUEUE, JSON.stringify(q));
}

export function getPendingFor(testId: string, studentId: string) {
  return getPending().find((p) => p.test_id === testId && p.student_id === studentId) || null;
}

/** Upload queued offline attempts. Returns number synced. */
export async function syncPending(): Promise<number> {
  const q = getPending();
  if (!q.length || !navigator.onLine) return 0;
  const left: any[] = [];
  let ok = 0;
  for (const p of q) {
    const { error } = await supabase.from("test_attempts").insert(p as any);
    // duplicate = already submitted earlier → drop it
    if (!error || error.code === "23505") ok++;
    else left.push(p);
  }
  localStorage.setItem(QUEUE, JSON.stringify(left));
  return ok;
}
