// Customer support chat for TOP ZERO. Public endpoint, no external SDK (plain fetch only).
// Env: GEMINI_API_KEY. Model: gemini-3.5-flash-lite (free tier, verified working with the project key).
const SUPA = Deno.env.get("SUPABASE_URL")!;
const SRK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Content-Type": "application/json" };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: cors });
const MODEL = "gemini-3.5-flash-lite";
const BUDGET_MS = 20000;
const FALLBACK = "استلمنا رسالتك وفريقنا هيرد عليك في أقرب وقت. ممكن كمان تتواصل معنا على واتساب.";
const clean = (s: string) => String(s || "").replace(/[%,()*]/g, " ").trim().slice(0, 60);

const H = () => ({ apikey: SRK, Authorization: "Bearer " + SRK, "Content-Type": "application/json" });

async function rest(path: string, init: any = {}) {
  try {
    const r = await fetch(SUPA + "/rest/v1/" + path, { ...init, headers: { ...H(), ...(init.headers || {}) } });
    const txt = await r.text();
    let json: any = null;
    try { json = txt ? JSON.parse(txt) : null; } catch (_e) { json = txt; }
    if (!r.ok) console.error("rest", path, r.status, String(txt).slice(0, 200));
    return { ok: r.ok, status: r.status, json };
  } catch (e) { console.error("rest err", path, String((e as any)?.message || e)); return { ok: false, status: 0, json: null }; }
}
const sel = (p: string) => rest(p);
const one = (p: string) => rest(p).then((r) => ({ ...r, json: Array.isArray(r.json) ? (r.json[0] ?? null) : r.json }));
const ins = (t: string, body: any, ret = false) => rest(t, { method: "POST", body: JSON.stringify(body), headers: { Prefer: ret ? "return=representation" : "return=minimal" } });
const upd = (p: string, body: any) => rest(p, { method: "PATCH", body: JSON.stringify(body) });
const enc = encodeURIComponent;

const TOOLS = [
  { name: "search_products", description: "Search active products by name/category text. Returns real price, old price and availability.", parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } },
  { name: "order_status", description: "Get the status of an order. Needs BOTH the order number and the phone number used on the order.", parameters: { type: "object", properties: { order_no: { type: "integer" }, phone: { type: "string" } }, required: ["order_no", "phone"] } },
  { name: "shipping_info", description: "Shipping price for a governorate (Arabic name).", parameters: { type: "object", properties: { governorate: { type: "string" } }, required: ["governorate"] } },
  { name: "request_human", description: "Log a request for a human agent to contact the customer on WhatsApp. Needs name and phone.", parameters: { type: "object", properties: { name: { type: "string" }, phone: { type: "string" }, note: { type: "string" } }, required: ["name", "phone"] } },
];

async function tool(name: string, a: any, sessionId: string) {
  if (name === "search_products") {
    const q = clean(a.query);
    const r = await sel("products?status=eq.active&or=(name_ar.ilike.*" + enc(q) + "*,name_en.ilike.*" + enc(q) + "*,desc_ar.ilike.*" + enc(q) + "*)&select=id,slug,name_ar,price,old_price&limit=5");
    const out = [];
    for (const p of (Array.isArray(r.json) ? r.json : [])) {
      const av = await sel("variant_availability?product_id=eq." + enc(p.id) + "&select=color,size,available");
      out.push({ name: p.name_ar, price: p.price, old_price: p.old_price, link: "product.html?p=" + p.slug, in_stock: (Array.isArray(av.json) ? av.json : []).filter((v: any) => v.available > 0).map((v: any) => v.color + "/" + v.size) });
    }
    return out.length ? out : { result: "no matching products" };
  }
  if (name === "order_status") {
    const r = await rest("rpc/track_order", { method: "POST", body: JSON.stringify({ p_no: a.order_no, p_phone: a.phone }) });
    return r.json ? { order_no: r.json.order_no, status: r.json.status } : { result: "no order matches this number and phone" };
  }
  if (name === "shipping_info") {
    const r = await one("shipping_rates?governorate=eq." + enc(clean(a.governorate)) + "&select=price,eta_text,active&limit=1");
    return r.json && r.json.active ? { price: r.json.price, eta: r.json.eta_text || "not specified" } : { result: "shipping to this governorate is not available or not set" };
  }
  if (name === "request_human") {
    const phone = String(a.phone || "").replace(/[^\d+]/g, "");
    if (phone.length < 10) return { result: "phone number looks invalid, ask again" };
    const r = await ins("support_requests", { session_id: sessionId, name: clean(a.name), phone: phone, note: String(a.note || "").slice(0, 500) });
    return r.ok ? { result: "logged. Tell the customer a team member will contact them on WhatsApp within 24 hours." } : { result: "failed to log the request" };
  }
  return { result: "unknown tool" };
}

async function gemini(key: string, payload: any, ms: number): Promise<{ ok: boolean; json?: any }> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), Math.max(1500, ms));
  try {
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent", {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(payload), signal: ctrl.signal,
    });
    if (!r.ok) { console.error("gemini", MODEL, r.status, (await r.text()).slice(0, 200)); return { ok: false }; }
    return { ok: true, json: await r.json() };
  } catch (e) { console.error("gemini abort", MODEL, String((e as any)?.message || e)); return { ok: false }; }
  finally { clearTimeout(t); }
}

async function catalog(): Promise<string> {
  const r = await sel("products?status=eq.active&select=id,slug,name_ar,price,old_price&limit=12");
  const rows = Array.isArray(r.json) ? r.json : [];
  const lines: string[] = [];
  for (const p of rows) {
    const av = await sel("variant_availability?product_id=eq." + enc(p.id) + "&select=color,size,available");
    const stock = (Array.isArray(av.json) ? av.json : []).filter((v: any) => v.available > 0).map((v: any) => v.color + "/" + v.size);
    lines.push("- " + p.name_ar + " | " + p.price + " جنيه" + (p.old_price ? " (قبل الخصم " + p.old_price + ")" : "") + " | متاح: " + (stock.join(", ") || "غير متوفر") + " | product.html?p=" + p.slug);
  }
  const sh = await sel("shipping_rates?select=governorate,price,eta_text,active&limit=40");
  const ship = (Array.isArray(sh.json) ? sh.json : []).filter((x: any) => x.active).map((x: any) => "- " + x.governorate + ": " + x.price + " جنيه" + (x.eta_text ? " (" + x.eta_text + ")" : ""));
  return "REAL STORE DATA (use these exact prices, sizes and shipping costs; never invent):\nProducts:\n" + (lines.join("\n") || "none") + "\nShipping (governorate: price):\n" + (ship.join("\n") || "none") + "\nPayment: cash on delivery.";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const b = await req.json();

    if (b.action === "translate") {
      const tok = (req.headers.get("authorization") || "").replace(/^Bearer /i, "");
      const ur = await fetch(SUPA + "/auth/v1/user", { headers: { apikey: SRK, Authorization: "Bearer " + tok } });
      if (!ur.ok) return J({ error: "auth" }, 401);
      const u = await ur.json();
      if (!u || !u.id) return J({ error: "auth" }, 401);
      const st = await one("staff?user_id=eq." + enc(u.id) + "&select=user_id&limit=1");
      if (!st.json) return J({ error: "forbidden" }, 403);
      const tx = String(b.text || "").trim().slice(0, 2000);
      const gk = Deno.env.get("GEMINI_API_KEY");
      if (!tx || !gk) return J({ text: "" });
      const r = await gemini(gk, { contents: [{ role: "user", parts: [{ text: "Translate this Arabic text from a clothing store product listing into natural, concise English. Output only the translation, nothing else:\n" + tx }] }] }, 15000);
      const text = r.ok ? (r.json?.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || "").join("").trim() : "";
      return J({ text: text });
    }

    let sess: any = b.session || null;
    if (sess) {
      const r = await one("chat_sessions?id=eq." + enc(sess.id) + "&select=id,token,taken_over_by&limit=1");
      if (!r.json || r.json.token !== sess.token) sess = null;
    }
    if (!sess) {
      const r = await ins("chat_sessions", {}, true);
      const row = Array.isArray(r.json) ? r.json[0] : r.json;
      sess = { id: row.id, token: row.token };
    }
    const rowR = await one("chat_sessions?id=eq." + enc(sess.id) + "&select=taken_over_by&limit=1");
    const takenOver = rowR.json ? rowR.json.taken_over_by : null;
    const read = async () => { const r = await sel("chat_messages?session_id=eq." + enc(sess.id) + "&select=id,role,content&order=id"); return Array.isArray(r.json) ? r.json : []; };
    if (b.action === "poll") return J({ session: sess, messages: await read() });
    if (b.action !== "send") return J({ error: "bad_action" }, 400);

    const text = String(b.text || "").trim().slice(0, 1000);
    if (!text) return J({ session: sess, messages: await read() });
    await ins("chat_messages", { session_id: sess.id, role: "customer", content: text });
    await upd("chat_sessions?id=eq." + enc(sess.id), { last_message_at: new Date().toISOString() });
    if (takenOver) return J({ session: sess, messages: await read() });

    const sett = await one("settings?key=eq.automation&select=value&limit=1");
    const au = (sett.json && sett.json.value) || {};
    const key = Deno.env.get("GEMINI_API_KEY");
    if (au.automation_enabled === false || au.support_bot_enabled === false || !key) {
      await ins("chat_messages", { session_id: sess.id, role: "ai", content: FALLBACK });
      return J({ session: sess, messages: await read() });
    }

    const hist = (await read()).slice(-14).map((m: any) => ({ role: m.role === "customer" ? "user" : "model", parts: [{ text: m.content }] }));
    const contents: any[] = hist;
    const system = "You are the customer support assistant of TOP ZERO, an Egyptian clothing brand (motto: For Your Comfort). Reply in the customer's language (Egyptian Arabic by default), short and friendly. Only state prices, stock, offers, shipping and order status that come from tool results; never invent them. Order status requires the order number AND phone from the customer. Payment is cash on delivery. Returns are handled by customer service: use request_human. If you cannot help or the customer asks for a person, ask for name and phone and call request_human.";
    let cat = "";
    try { cat = await catalog(); } catch (_e) { cat = ""; }
    const deadline = Date.now() + BUDGET_MS;
    let reply = "";
    for (let step = 0; step < 3; step++) {
      const left = deadline - Date.now();
      if (left < 2000) break;
      const r = await gemini(key, { systemInstruction: { parts: [{ text: system + (cat ? "\n\n" + cat : "") }] }, contents: contents, tools: [{ functionDeclarations: TOOLS }] }, left);
      if (!r.ok) break;
      const parts = r.json?.candidates?.[0]?.content?.parts || [];
      const calls = parts.filter((p: any) => p.functionCall);
      if (!calls.length) { reply = parts.map((p: any) => p.text || "").join("").trim(); break; }
      contents.push({ role: "model", parts: parts });
      const responses = [];
      for (const c of calls) { responses.push({ functionResponse: { name: c.functionCall.name, response: { data: await tool(c.functionCall.name, c.functionCall.args || {}, sess.id) } } }); }
      contents.push({ role: "user", parts: responses });
    }
    if (!reply) reply = FALLBACK;
    const again = await one("chat_sessions?id=eq." + enc(sess.id) + "&select=taken_over_by&limit=1");
    if (reply && !(again.json && again.json.taken_over_by)) await ins("chat_messages", { session_id: sess.id, role: "ai", content: reply });
    return J({ session: sess, messages: await read() });
  } catch (e) { return J({ error: String((e as any)?.message || e) }, 500); }
});
