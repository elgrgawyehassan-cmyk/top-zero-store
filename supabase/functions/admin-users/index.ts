// Owner-only staff management: create a staff login (email + password), reset a password, delete a staff login.
// Passwords are written to Supabase Auth and never stored, logged or returned.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Content-Type": "application/json" };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: cors });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const SECS = ["orders", "products", "stock", "customers", "coupons", "shipping", "settings", "chat", "visitors", "reports", "audit"];
const cleanPerms = (p: any) => { const o: Record<string, string> = {}; for (const s of SECS) { const v = p && p[s]; if (v === "view" || v === "edit") o[s] = v; } return o; };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const b = await req.json();
    const token = String(b.jwt || (req.headers.get("Authorization") || "").replace("Bearer ", ""));
    const ur = await fetch(Deno.env.get("SUPABASE_URL") + "/auth/v1/user", { headers: { Authorization: "Bearer " + token, apikey: Deno.env.get("SUPABASE_ANON_KEY") || "" } });
    const uj = ur.ok ? await ur.json() : null;
    const u = uj && uj.id ? { user: uj as { id: string; email: string } } : null;
    if (!u?.user) return J({ error: "login_required", why: "auth " + ur.status + " " + (await ur.text()).slice(0, 120) }, 401);
    const { data: me } = await admin.from("staff").select("role,active").eq("user_id", u.user.id).maybeSingle();
    if (!me?.active || me.role !== "owner") return J({ error: "forbidden" }, 403);
    const log = (action: string, entity_id: string, details: unknown) => admin.from("audit_log").insert({ actor: u.user!.id, actor_email: u.user!.email, source: "panel", action, entity: "staff", entity_id, details });

    if (b.action === "create") {
      const email = String(b.email || "").trim().toLowerCase(), password = String(b.password || "");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return J({ error: "bad_email" }, 400);
      if (password.length < 8) return J({ error: "weak_password" }, 400);
      const { data: c, error: ce } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (ce || !c?.user) return J({ error: /already|exists|registered/i.test(String(ce?.message)) ? "email_exists" : "create_failed" }, 400);
      const perms = cleanPerms(b.perms);
      const { error: ie } = await admin.from("staff").insert({ user_id: c.user.id, email, full_name: String(b.full_name || "").slice(0, 80) || null, role: "staff", perms, active: true });
      if (ie) { await admin.auth.admin.deleteUser(c.user.id); return J({ error: "create_failed" }, 500); }
      await log("staff.create", c.user.id, { email, perms });
      return J({ ok: true, user_id: c.user.id });
    }
    if (b.action === "set_password") {
      const password = String(b.password || ""); if (password.length < 8) return J({ error: "weak_password" }, 400);
      const { data: t } = await admin.from("staff").select("email").eq("user_id", b.user_id).maybeSingle(); if (!t) return J({ error: "not_found" }, 404);
      const { error } = await admin.auth.admin.updateUserById(b.user_id, { password }); if (error) return J({ error: "update_failed" }, 500);
      await log("staff.password_reset", b.user_id, { email: t.email });
      return J({ ok: true });
    }
    if (b.action === "delete") {
      if (b.user_id === u.user.id) return J({ error: "self_change" }, 400);
      const { data: t } = await admin.from("staff").select("email,role").eq("user_id", b.user_id).maybeSingle(); if (!t) return J({ error: "not_found" }, 404);
      if (t.role === "owner") return J({ error: "last_owner" }, 400);
      await log("staff.delete", b.user_id, { email: t.email });
      const { error } = await admin.auth.admin.deleteUser(b.user_id); if (error) return J({ error: "delete_failed" }, 500);
      return J({ ok: true });
    }
    return J({ error: "bad_action" }, 400);
  } catch (e) { return J({ error: String((e as any).message || e) }, 500); }
});
