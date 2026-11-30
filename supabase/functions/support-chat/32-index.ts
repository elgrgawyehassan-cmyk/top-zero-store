// Customer support chat. Public endpoint. The bot has only safe tools:
// product search (real price + availability), order status (needs matching order number AND phone), log a human support request.
// Env: GEMINI_API_KEY (optional; without it the chat saves messages and tells the customer staff will reply).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Content-Type": "application/json" };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: cors });
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const clean = (s: string) => String(s || "").replace(/[%,()*]/g, " ").trim().slice(0, 60);

const TOOLS = [
  { name: "search_products", description: "Search active products by name/category text. Returns real price, old price and availability.", parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } },
  { name: "order_status", description: "Get the status of an order. Needs BOTH the order number and the phone number used on the order.", parameters: { type: "object", properties: { order_no: { type: "integer" }, phone: { type: "string" } }, required: ["order_no", "phone"] } },
  { name: "shipping_info", description: "Shipping price for a governorate (Arabic name).", parameters: { type: "object", properties: { governorate: { type: "string" } }, required: ["governorate"] } },
  { name: "request_human", description: "Log a request for a human agent to contact the customer on WhatsApp. Needs name and phone.", parameters: { type: "object", properties: { name: { type: "string" }, phone: { type: "string" }, note: { type: "string" } }, required: ["name", "phone"] } },
];

async function tool(name: string, a: any, sessionId: string) {
  if (name === "search_products") {
    const q = clean(a.query);
    const { data } = await db.from("products").select("id,slug,name_ar,name_en,price,old_price,status").eq("status", "active").or(`name_ar.ilike.%${q}%,name_en.ilike.%${q}%,desc_ar.ilike.%${q}%`).limit(5);
    const out = [];
    for (const p of data || []) { const { data: av } = await db.from("variant_availability").select("color,size,available").eq("product_id", p.id); out.push({ name: p.name_ar, price: p.price, old_price: p.old_price, link: "product.html?p=" + p.slug, in_stock: (av || []).filter((v) => v.available > 0).map((v) => `${v.color}/${v.size}`) }); }
    return out.length ? out : { result: "no matching products" };
  }
  if (name === "order_status") {
    const { data } = await db.rpc("track_order", { p_no: a.order_no, p_phone: a.phone });
    return data ? { order_no: data.order_no, status: data.status } : { result: "no order matches this number and phone" };
  }
  if (name === "shipping_info") {
    const { data } = await db.from("shipping_rates").select("price,eta_text,active").eq("governorate", clean(a.governorate)).maybeSingle();
    return data && data.active ? { price: data.price, eta: data.eta_text || "not specified" } : { result: "shipping to this governorate is not available or not set" };
  }
  if (name === "request_human") {
    const phone = String(a.phone || "").replace(/[^\d+]/g, "");
    if (phone.length < 10) return { result: "phone number looks invalid, ask again" };
    const { error } = await db.from("support_requests").insert({ session_id: sessionId, name: clean(a.name), phone, note: String(a.note || "").slice(0, 500) });
    return error ? { result: "failed to log the request" } : { result: "logged. Tell the customer a team member will contact them on WhatsApp within 24 hours." };
  }
  return { result: "unknown tool" };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const b = await req.json(); let sess = b.session as { id: string; token: string } | null;
    if (sess) { const { data } = await db.from("chat_sessions").select("id,token,taken_over_by").eq("id", sess.id).maybeSingle(); if (!data || data.token !== sess.token) sess = null; }
    if (!sess) { const { data } = await db.from("chat_sessions").insert({}).select("id,token").single(); sess = { id: data!.id, token: data!.token }; }
    const sessionRow = (await db.from("chat_sessions").select("taken_over_by").eq("id", sess.id).single()).data!;
    const read = async () => { const { data } = await db.from("chat_messages").select("id,role,content").eq("session_id", sess!.id).order("id"); return data || []; };
    if (b.action === "poll") return J({ session: sess, messages: await read() });
    if (b.action !== "send") return J({ error: "bad_action" }, 400);

    const text = String(b.text || "").trim().slice(0, 1000); if (!text) return J({ session: sess, messages: await read() });
    await db.from("chat_messages").insert({ session_id: sess.id, role: "customer", content: text });
    await db.from("chat_sessions").update({ last_message_at: new Date().toISOString() }).eq("id", sess.id);
    if (sessionRow.taken_over_by) return J({ session: sess, messages: await read() });   // admin took over: stay silent

    const { data: sett } = await db.from("settings").select("value").eq("key", "automation").maybeSingle(); const au = sett?.value || {};
    const key = Deno.env.get("GEMINI_API_KEY"); const off = au.automation_enabled === false || au.support_bot_enabled === false || !key;
    if (off) {
      await db.from("chat_messages").insert({ session_id: sess.id, role: "ai", content: "استلمنا رسالتك وفريقنا هيرد عليك في أقرب وقت. ممكن كمان تتواصل معنا على واتساب." });
      return J({ session: sess, messages: await read() });
    }
    const hist = (await read()).slice(-14).map((m) => ({ role: m.role === "customer" ? "user" : "model", parts: [{ text: m.content }] }));
    const contents: any[] = hist; let reply = "";
    const system = "You are the customer support assistant of TOP ZERO, an Egyptian clothing brand (motto: For Your Comfort). Reply in the customer's language (Egyptian Arabic by default), short and friendly. Only state prices, stock, offers, shipping and order status that come from tool results; never invent them. Order status requires the order number AND phone from the customer. Payment is cash on delivery. Returns are handled by customer service: use request_human. If you cannot help or the customer asks for a person, ask for name and phone and call request_human.";
    const model = Deno.env.get("GEMINI_MODEL") || "gemini-2.0-flash";
    for (let step = 0; step < 4; step++) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key! }, body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, tools: [{ functionDeclarations: TOOLS }] }) });
      if (!r.ok) { reply = "في مشكلة مؤقتة عندنا. فريقنا هيتواصل معاك قريب."; break; }
      const parts = (await r.json()).candidates?.[0]?.content?.parts || []; const calls = parts.filter((p: any) => p.functionCall);
      if (!calls.length) { reply = parts.map((p: any) => p.text || "").join("").trim(); break; }
      contents.push({ role: "model", parts });
      contents.push({ role: "user", parts: await Promise.all(calls.map(async (c: any) => ({ functionResponse: { name: c.functionCall.name, response: { data: await tool(c.functionCall.name, c.functionCall.args || {}, sess!.id) } } }))) });
    }
    // re-check takeover: an admin may have joined while the model was thinking
    const again = (await db.from("chat_sessions").select("taken_over_by").eq("id", sess.id).single()).data!;
    if (reply && !again.taken_over_by) await db.from("chat_messages").insert({ session_id: sess.id, role: "ai", content: reply });
    return J({ session: sess, messages: await read() });
  } catch (e) { return J({ error: String((e as any).message || e) }, 500); }
});
