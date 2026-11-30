// Admin AI assistant. Verifies the caller is an active staff member, then lets Gemini call a fixed set of tools.
// Every tool runs with the CALLER's role checks and is written to audit_log (source = 'ai').
// Env (Supabase > Edge Functions > Secrets): GEMINI_API_KEY (required), GEMINI_MODEL (optional). SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are provided automatically.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Content-Type": "application/json" };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: cors });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const SENSITIVE = new Set(["set_order_status_cancel"]);
const TOOLS = [
  { name: "list_orders", description: "List recent orders, optionally filtered by status (pending, confirmed, processing, shipped, delivered, cancelled, returned) or search text (order number, name, phone).", parameters: { type: "object", properties: { status: { type: "string" }, search: { type: "string" }, limit: { type: "integer" } } } },
  { name: "get_order", description: "Read one order with items by order number.", parameters: { type: "object", properties: { order_no: { type: "integer" } }, required: ["order_no"] } },
  { name: "set_order_status", description: "Change an order status. Cancelling or returning needs the admin's confirmation in chat (handled automatically).", parameters: { type: "object", properties: { order_no: { type: "integer" }, status: { type: "string", enum: ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "returned"] }, note: { type: "string" } }, required: ["order_no", "status"] } },
  { name: "low_stock", description: "List variants whose available stock is at or below the threshold.", parameters: { type: "object", properties: { threshold: { type: "integer" } } } },
  { name: "restock", description: "Add quantity to a product variant in a warehouse (uses default warehouse if not given).", parameters: { type: "object", properties: { sku_or_name: { type: "string" }, color: { type: "string" }, size: { type: "string" }, qty: { type: "integer" } }, required: ["sku_or_name", "qty"] } },
  { name: "create_coupon", description: "Create a coupon. type: percentage | fixed | free_shipping. value is percent or amount.", parameters: { type: "object", properties: { code: { type: "string" }, type: { type: "string", enum: ["percentage", "fixed", "free_shipping"] }, value: { type: "number" }, min_order: { type: "number" }, max_uses: { type: "integer" }, ends_at: { type: "string", description: "ISO date" } }, required: ["code", "type"] } },
  { name: "sales_stats", description: "Sales totals, orders count, top products for the last N days.", parameters: { type: "object", properties: { days: { type: "integer" } } } },
  { name: "set_product_visibility", description: "Hide or show a product (status hidden/active) by name or SKU.", parameters: { type: "object", properties: { sku_or_name: { type: "string" }, visible: { type: "boolean" } }, required: ["sku_or_name", "visible"] } },
];

async function audit(actor: any, action: string, entity: string, id: string, details: unknown) {
  await admin.from("audit_log").insert({ actor: actor.id, actor_email: actor.email, source: "ai", action: "ai." + action, entity, entity_id: id, details });
}
const clean = (s: string) => String(s || "").replace(/[%,()*]/g, " ").trim();
async function findProduct(q: string) {
  const c = clean(q);
  const { data } = await admin.from("products").select("id,name_ar,name_en,sku").or(`sku.eq.${c},name_ar.ilike.%${c}%,name_en.ilike.%${c}%`).limit(3);
  if (!data || data.length === 0) return { err: "product not found" };
  if (data.length > 1 && !data.some((p) => p.sku === c)) return { err: "several products match: " + data.map((p) => p.name_en).join(", ") + ". Ask the admin which one." };
  return { p: data.find((p) => p.sku === c) || data[0] };
}
const ROLE_FOR: Record<string, string[]> = { list_orders: ["manager", "orders"], get_order: ["manager", "orders"], set_order_status: ["manager", "orders"], low_stock: ["manager", "inventory"], restock: ["manager", "inventory"], create_coupon: ["manager"], sales_stats: ["manager"], set_product_visibility: ["manager", "content"] };

async function runTool(user: any, role: string, name: string, a: any): Promise<{ ok: boolean; data?: unknown; text: string }> {
  const need = ROLE_FOR[name]; if (!need) return { ok: false, text: "unknown tool " + name };
  if (role !== "owner" && !need.includes(role)) return { ok: false, text: "هذا الدور لا يملك صلاحية: " + name };
  try {
    if (name === "list_orders") {
      let q = admin.from("orders").select("order_no,customer_name,phone,status,total,created_at").order("created_at", { ascending: false }).limit(Math.min(a.limit || 10, 30));
      if (a.status) q = q.eq("status", a.status);
      if (a.search) { const s = clean(a.search); q = q.or(`customer_name.ilike.%${s}%,phone.ilike.%${s}%` + (/^\d+$/.test(s) ? `,order_no.eq.${s}` : "")); }
      const { data, error } = await q; if (error) throw error; return { ok: true, data, text: `${data!.length} orders` };
    }
    if (name === "get_order") {
      const { data, error } = await admin.from("orders").select("*, order_items(*)").eq("order_no", a.order_no).maybeSingle(); if (error) throw error;
      return data ? { ok: true, data, text: "order " + a.order_no } : { ok: false, text: "order not found" };
    }
    if (name === "set_order_status") {
      const { data: o } = await admin.from("orders").select("id,status").eq("order_no", a.order_no).maybeSingle(); if (!o) return { ok: false, text: "order not found" };
      // run the real DB function as the caller so its own role check and audit apply
      const c = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: user.token } } });
      const { error } = await c.rpc("set_order_status", { p_order: o.id, p_status: a.status, p_note: (a.note ? a.note + " " : "") + "(via AI assistant)" }); if (error) throw error;
      const { data: v } = await admin.from("orders").select("status").eq("id", o.id).single();
      await audit(user, "order_status", "orders", o.id, { order_no: a.order_no, to: a.status });
      return v!.status === a.status ? { ok: true, data: { order_no: a.order_no, status: v!.status }, text: `Order #${a.order_no} is now ${v!.status}` } : { ok: false, text: "status did not change" };
    }
    if (name === "low_stock") {
      const th = a.threshold ?? 3;
      const { data, error } = await admin.from("variant_availability").select("variant_id,product_id,color,size,available").lte("available", th).order("available").limit(40); if (error) throw error;
      const ids = [...new Set(data!.map((x) => x.product_id))]; const { data: ps } = await admin.from("products").select("id,name_ar,sku").in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
      return { ok: true, data: data!.map((x) => ({ ...x, product: ps?.find((p) => p.id === x.product_id)?.name_ar })), text: `${data!.length} variants low` };
    }
    if (name === "restock") {
      const f = await findProduct(a.sku_or_name); if (!f.p) return { ok: false, text: f.err! };
      let q = admin.from("product_variants").select("id,color,size").eq("product_id", f.p.id); if (a.color) q = q.ilike("color", a.color); if (a.size) q = q.ilike("size", a.size);
      const { data: vs } = await q; if (!vs || vs.length !== 1) return { ok: false, text: vs && vs.length > 1 ? "specify color and size: " + vs.map((v) => v.color + "/" + v.size).join(", ") : "variant not found" };
      const { data: w } = await admin.from("warehouses").select("id").eq("active", true).order("priority", { ascending: false }).limit(1).single();
      const { data: cur } = await admin.from("stock").select("qty").eq("variant_id", vs[0].id).eq("warehouse_id", w!.id).maybeSingle();
      const before = cur?.qty ?? 0;
      if (!cur) await admin.from("stock").insert({ variant_id: vs[0].id, warehouse_id: w!.id, qty: 0 });
      await admin.from("stock").update({ qty: before + a.qty }).eq("variant_id", vs[0].id).eq("warehouse_id", w!.id);
      await admin.from("stock_movements").insert({ variant_id: vs[0].id, warehouse_id: w!.id, qty_before: before, qty_after: before + a.qty, delta: a.qty, reason: "purchase", actor: user.id });
      const { data: chk } = await admin.from("stock").select("qty").eq("variant_id", vs[0].id).eq("warehouse_id", w!.id).single();
      await audit(user, "restock", "product_variants", vs[0].id, { before, after: chk!.qty });
      return chk!.qty === before + a.qty ? { ok: true, data: { product: f.p.name_ar, before, after: chk!.qty }, text: `${f.p.name_ar} ${vs[0].color}/${vs[0].size}: ${before} -> ${chk!.qty}` } : { ok: false, text: "verification failed" };
    }
    if (name === "create_coupon") {
      const row: any = { code: String(a.code).toUpperCase().trim(), type: a.type, value: a.value ?? 0, min_order: a.min_order ?? 0, max_uses: a.max_uses ?? null, ends_at: a.ends_at ?? null, active: true };
      const { data, error } = await admin.from("coupons").insert(row).select().single(); if (error) throw error;
      await audit(user, "coupon_create", "coupons", data.id, row); return { ok: true, data, text: `Coupon ${data.code} created` };
    }
    if (name === "sales_stats") {
      const since = new Date(Date.now() - (a.days || 30) * 864e5).toISOString();
      const { data: os } = await admin.from("orders").select("id,total,status").gte("created_at", since);
      const good = (os || []).filter((o) => !["cancelled", "returned"].includes(o.status));
      const { data: items } = await admin.from("order_items").select("name,qty,order_id").in("order_id", good.map((o) => o.id).slice(0, 500));
      const tp: Record<string, number> = {}; (items || []).forEach((i) => (tp[i.name] = (tp[i.name] || 0) + i.qty));
      return { ok: true, data: { orders: os!.length, sales: good.reduce((s, o) => s + Number(o.total), 0), top: Object.entries(tp).sort((x, y) => y[1] - x[1]).slice(0, 5) }, text: "stats" };
    }
    if (name === "set_product_visibility") {
      const f = await findProduct(a.sku_or_name); if (!f.p) return { ok: false, text: f.err! };
      const status = a.visible ? "active" : "hidden";
      const { error } = await admin.from("products").update({ status }).eq("id", f.p.id); if (error) throw error;
      const { data: chk } = await admin.from("products").select("status").eq("id", f.p.id).single();
      await audit(user, "product_visibility", "products", f.p.id, { status });
      return chk!.status === status ? { ok: true, data: { product: f.p.name_ar, status }, text: `${f.p.name_ar} is now ${status}` } : { ok: false, text: "verification failed" };
    }
  } catch (e) { return { ok: false, text: "failed: " + ((e as any).message || e) }; }
  return { ok: false, text: "unhandled" };
}

const needsConfirm = (name: string, a: any) => name === "set_order_status" && ["cancelled", "returned"].includes(a.status);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const token = req.headers.get("Authorization") || "";
    const { data: u } = await admin.auth.getUser(token.replace("Bearer ", ""));
    if (!u?.user) return J({ error: "login_required" }, 401);
    const { data: st } = await admin.from("staff").select("role,active").eq("user_id", u.user.id).maybeSingle();
    if (!st?.active) return J({ error: "not_admin" }, 403);
    const user = { id: u.user.id, email: u.user.email, token };
    const { data: sett } = await admin.from("settings").select("value").eq("key", "automation").maybeSingle();
    const au = sett?.value || {}; if (au.automation_enabled === false || au.ai_agent_enabled === false) return J({ error: "automation_off" }, 503);
    const body = await req.json();

    // Admin pressed "confirm" on a sensitive action: execute exactly that action (re-checked server side).
    if (body.confirm) {
      const c = body.confirm; if (!needsConfirm(c.tool, c.args)) return J({ error: "not_a_pending_action" }, 400);
      const r = await runTool(user, st.role, c.tool, c.args); return J({ actions: [{ ok: r.ok, text: r.text }], reply: r.ok ? "تم." : "فشل التنفيذ: " + r.text });
    }
    const key = Deno.env.get("GEMINI_API_KEY"); if (!key) return J({ error: "ai_not_configured" }, 503);
    const model = Deno.env.get("GEMINI_MODEL") || "gemini-2.0-flash";
    const contents: any[] = (body.messages || []).slice(-20).map((m: any) => ({ role: m.role === "model" ? "model" : "user", parts: [{ text: String(m.text).slice(0, 4000) }] }));
    const actions: any[] = []; let pending: any = null;
    const system = "You are the TOP ZERO store admin assistant. Reply in Egyptian Arabic, short. Use the tools for every real data or action; never invent orders, stock or results. Report only what tool results say, and say clearly when a tool failed. Never claim success without an ok result.";
    for (let step = 0; step < 6; step++) {
      const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, tools: [{ functionDeclarations: TOOLS }] }) });
      if (!resp.ok) return J({ error: "gemini_error_" + resp.status }, 502);
      const j = await resp.json(); const parts = j.candidates?.[0]?.content?.parts || [];
      const calls = parts.filter((p: any) => p.functionCall);
      if (!calls.length) return J({ reply: parts.map((p: any) => p.text || "").join("").trim() || "تم.", actions, pending_action: pending });
      contents.push({ role: "model", parts });
      const results: any[] = [];
      for (const c of calls) {
        const { name, args } = c.functionCall;
        if (needsConfirm(name, args || {})) { pending = { tool: name, args, summary: `${name === "set_order_status" ? "تغيير حالة الطلب #" + args.order_no + " إلى " + args.status + " (يرجّع المخزون)" : name}` }; results.push({ functionResponse: { name, response: { ok: false, text: "needs admin confirmation; the admin will be asked to confirm in the chat. Do not claim it was done." } } }); continue; }
        const r = await runTool(user, st.role, name, args || {}); actions.push({ ok: r.ok, text: r.text });
        results.push({ functionResponse: { name, response: { ok: r.ok, text: r.text, data: r.data ?? null } } });
      }
      contents.push({ role: "user", parts: results });
    }
    return J({ reply: "الطلب معقد، جرب تقسمه.", actions, pending_action: pending });
  } catch (e) { return J({ error: String((e as any).message || e) }, 500); }
});
