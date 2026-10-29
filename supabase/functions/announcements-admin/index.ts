import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const enc = new TextEncoder();
const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
const fromBase64Url = (value: string) => {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};
async function sign(payload: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toBase64Url(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(payload))));
}
async function verifyToken(token: string, secret: string) {
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;
  const expected = await sign(payload, secret);
  if (expected !== signature) return false;
  try {
    const data = JSON.parse(new TextDecoder().decode(fromBase64Url(payload)));
    return data.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const adminPassword = Deno.env.get("ADMIN_PASSWORD");
  const sessionSecret = Deno.env.get("ANNOUNCEMENTS_SESSION_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!adminPassword || !sessionSecret || !supabaseUrl || !serviceKey) {
    return json({ error: "Server configuration is incomplete. Set the required function secrets." }, 500);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  if (body.action === "login") {
    if (typeof body.password !== "string" || body.password !== adminPassword) {
      return json({ error: "Invalid admin password" }, 401);
    }
    const payload = toBase64Url(enc.encode(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 8 * 60 * 60 })));
    return json({ token: payload + "." + await sign(payload, sessionSecret) });
  }

  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!await verifyToken(token, sessionSecret)) return json({ error: "Admin session expired. Please log in again." }, 401);

  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const action = body.action;

  if (action === "list") {
    const { data, error } = await db.from("school_announcements").select("*").order("created_at", { ascending: false });
    if (error) return json({ error: error.message }, 400);
    return json({ data });
  }

  if (action === "create") {
    const { id: _ignored, created_at: _created, updated_at: _updated, ...payload } = (body.record ?? {}) as Record<string, unknown>;
    const { data, error } = await db.from("school_announcements").insert(payload).select("*").single();
    if (error) return json({ error: error.message }, 400);
    return json({ data });
  }

  if (action === "update") {
    if (typeof body.id !== "string") return json({ error: "Missing record id" }, 400);
    const { id: _ignored, created_at: _created, updated_at: _updated, ...payload } = (body.record ?? {}) as Record<string, unknown>;
    const { data, error } = await db.from("school_announcements").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", body.id).select("*").single();
    if (error) return json({ error: error.message }, 400);
    return json({ data });
  }

  if (action === "delete") {
    if (typeof body.id !== "string") return json({ error: "Missing record id" }, 400);
    const { error } = await db.from("school_announcements").delete().eq("id", body.id);
    if (error) return json({ error: error.message }, 400);
    return json({ success: true });
  }

  return json({ error: "Unsupported action" }, 400);
});
