/* TOP ZERO admin panel. Every action goes through Supabase with the logged-in admin's session;
   permissions are enforced by Row Level Security and RPC functions in the database, not by hiding buttons. */
(function () {
  const C = window.TZ_CONFIG || {}, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const root = $('#root');
  if (!window.supabase || !C.SUPABASE_URL || !C.SUPABASE_ANON_KEY) { root.innerHTML = '<div class="login"><h2>لوحة التحكم غير متصلة</h2><p>املأ SUPABASE_URL و SUPABASE_ANON_KEY في js/config.js (راجع SETUP.md).</p></div>'; return; }
  const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
  const money = (n) => Number(n || 0).toLocaleString('ar-EG', { maximumFractionDigits: 2 }) + ' ج.م';
  const dt = (d) => (d ? new Date(d).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' }) : '');
  const toast = (m, err) => { const d = document.createElement('div'); d.textContent = m; if (err) d.className = 'e'; $('#toast').appendChild(d); setTimeout(() => d.remove(), err ? 6000 : 2800); };
  const ERRS = { forbidden: 'ليس لديك صلاحية لهذا الإجراء', negative_stock: 'الكمية غير كافية', user_not_found: 'المستخدم غير موجود: لازم يسجل حساب الأول', owner_already_exists: 'يوجد مالك بالفعل', last_owner: 'لا يمكن إيقاف أو حذف آخر مالك', self_change: 'لا يمكنك إيقاف أو تغيير حسابك أنت', email_exists: 'الإيميل ده عنده حساب بالفعل', weak_password: 'كلمة المرور لازم 8 أحرف على الأقل', bad_email: 'الإيميل غير صحيح', create_failed: 'تعذر إنشاء الحساب' };
  const shrink = (f) => new Promise((res) => { if (!/^image\/(jpe?g|png|webp)/.test(f.type) || f.size < 300000) return res(f); const im = new Image(), u = URL.createObjectURL(f); im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); c.toBlob((b) => { URL.revokeObjectURL(u); res(b ? new File([b], f.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : f); }, 'image/jpeg', 0.85); }; im.onerror = () => res(f); im.src = u; });
  const fail = (e) => { const m = String((e && e.message) || e); const k = Object.keys(ERRS).find((x) => m.includes(x)); toast(k ? ERRS[k] : m, true); return null; };
  const rpc = async (n, a) => { const { data, error } = await sb.rpc(n, a); if (error) return fail(error) && null; return data === null || data === undefined ? true : data; };
  const ST = { pending: 'في انتظار التأكيد', confirmed: 'تم التأكيد', processing: 'قيد التجهيز', shipped: 'تم الشحن', delivered: 'تم التسليم', cancelled: 'ملغي', returned: 'مرتجع' };
  const PST = { draft: 'مسودة', active: 'منشور', out_of_stock: 'نفد المخزون', hidden: 'مخفي', archived: 'مؤرشف' };
  const ROLES = { owner: 'مالك', staff: 'موظف', manager: 'مدير', inventory: 'مخزون', orders: 'طلبات', content: 'محتوى' };
  const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
  let me = null, role = null, perms = {};

  /* ---------- helpers: modal, form, data table ---------- */
  function modal(html, wide) { const m = document.createElement('div'); m.className = 'mdl'; m.innerHTML = '<div>' + html + '</div>'; m.addEventListener('mousedown', (e) => { if (e.target === m) m.remove(); }); document.body.appendChild(m); m.close = () => m.remove(); return m; }
  function formHTML(fields, v) {
    return '<div class="fg">' + fields.map((f) => {
      const val = v && v[f.k] !== undefined && v[f.k] !== null ? v[f.k] : (f.def ?? ''); const id = 'f_' + f.k, w = f.w ? ' class="w"' : '';
      if (f.t === 'checkbox') return `<label class="ck"><input type="checkbox" id="${id}" ${val === true || val === 'true' ? 'checked' : ''}> ${esc(f.l)}</label>`;
      if (f.t === 'textarea') return `<label${f.w === false ? '' : ' class="w"'}>${esc(f.l)}<textarea id="${id}">${esc(val)}</textarea></label>`;
      if (f.t === 'select') return `<label${w}>${esc(f.l)}<select id="${id}">${f.o.map((o) => { const [a, b] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(a)}" ${String(a) === String(val) ? 'selected' : ''}>${esc(b)}</option>`; }).join('')}</select></label>`;
      if (f.t === 'multi') return `<label class="w">${esc(f.l)}<select id="${id}" multiple size="5">${f.o.map(([a, b]) => `<option value="${esc(a)}" ${(val || []).includes(a) ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>`;
      if (f.t === 'pick') return `<div class="w pk" id="${id}" data-v='${esc(JSON.stringify(val || []))}'><span>${esc(f.l)}</span><input class="pks" type="search" placeholder="ابحث بالاسم أو رقم الموبايل..." autocomplete="off"><div class="pkr"></div><div class="pkc"></div></div>`;
      if (f.t === 'date') return `<label${w}>${esc(f.l)}<input type="date" id="${id}" value="${val ? new Date(new Date(val) - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10) : ''}"></label>`;
      if (f.t === 'datetime') return `<label${w}>${esc(f.l)}<input type="datetime-local" id="${id}" value="${val ? new Date(new Date(val) - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : ''}"></label>`;
      return `<label${w}>${esc(f.l)}<input id="${id}" type="${f.t || 'text'}" ${f.step ? `step="${f.step}"` : ''} value="${esc(val)}" ${f.ro ? 'disabled' : ''}></label>`;
    }).join('') + '</div>';
  }
  function readForm(fields, root2) {
    const o = {}; fields.forEach((f) => { const e = $('#f_' + f.k, root2); if (!e || e.disabled) return;
      if (f.t === 'checkbox') o[f.k] = e.checked; else if (f.t === 'pick') { try { o[f.k] = JSON.parse(e.dataset.v || '[]'); } catch (x) { o[f.k] = []; } } else if (f.t === 'date') o[f.k] = e.value ? (f.end ? new Date(e.value + 'T23:59:59').toISOString() : new Date(e.value + 'T00:00:00').toISOString()) : null; else if (f.t === 'multi') o[f.k] = [...e.selectedOptions].map((x) => x.value);
      else if (f.t === 'number') o[f.k] = e.value === '' ? (f.z !== undefined ? f.z : null) : Number(e.value); else if (f.t === 'datetime') o[f.k] = e.value ? new Date(e.value).toISOString() : null;
      else o[f.k] = e.value === '' && f.nullable ? null : e.value; }); return o;
  }
  function initPick(root2, fields) { fields.filter((f) => f.t === 'pick').forEach((f) => { const box = $('#f_' + f.k, root2); if (!box) return; const inp = $('.pks', box), res = $('.pkr', box), chips = $('.pkc', box); const lab = (id) => { const x = f.o.find((q) => q[0] === id); return x ? x[1] : 'عميل محذوف'; };
      const get = () => JSON.parse(box.dataset.v || '[]'), set = (a) => { box.dataset.v = JSON.stringify(a); drawC(); };
      const drawC = () => { chips.innerHTML = get().map((id) => `<span class="chip">${esc(lab(id))} <b data-x="${esc(id)}">✕</b></span>`).join('') || '<small class="mut">الكل (لم تحدد عملاء)</small>'; $$('[data-x]', chips).forEach((b) => (b.onclick = () => set(get().filter((i) => i !== b.dataset.x)))); };
      inp.oninput = () => { const q = inp.value.trim().toLowerCase(); if (!q) { res.innerHTML = ''; return; } const m2 = f.o.filter((x) => x[1].toLowerCase().includes(q) && !get().includes(x[0])).slice(0, 8); res.innerHTML = m2.length ? m2.map((x) => `<button type="button" class="btn sm o" data-a="${esc(x[0])}">${esc(x[1])}</button>`).join('') : '<small class="mut">لا نتائج</small>'; $$('[data-a]', res).forEach((b) => (b.onclick = () => { set(get().concat(b.dataset.a)); inp.value = ''; res.innerHTML = ''; })); };
      drawC(); }); }
  function dtable(el, o) { // o: cols[{k,l,f(row),s}], rows, per, searchKeys, filters[{k,l,opts}], onRow
    let q = '', sk = null, sd = 1, pg = 0, flt = {}; const per = o.per || 20;
    const draw = () => {
      let r = o.rows.filter((x) => (!q || (o.searchKeys || o.cols.map((c) => c.k)).some((k) => String(x[k] ?? '').toLowerCase().includes(q))) && Object.entries(flt).every(([k, v]) => !v || String(x[k]) === v));
      if (sk) r = r.slice().sort((a, b) => (a[sk] > b[sk] ? 1 : a[sk] < b[sk] ? -1 : 0) * sd);
      const pages = Math.max(1, Math.ceil(r.length / per)); pg = Math.min(pg, pages - 1);
      el.innerHTML = `<div class="toolbar"><input placeholder="بحث..." value="${esc(q)}" id="dq">${(o.filters || []).map((f) => `<select data-fk="${f.k}"><option value="">${esc(f.l)}</option>${f.opts.map(([a, b]) => `<option value="${esc(a)}" ${flt[f.k] === a ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>`).join('')}<span class="mut">${r.length} نتيجة</span></div><div style="overflow:auto"><table class="tbl"><tr>${o.cols.map((c) => `<th ${c.s === false ? '' : `data-s="${c.k}" style="cursor:pointer"`}>${esc(c.l)}${sk === c.k ? (sd > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr>${r.slice(pg * per, pg * per + per).map((x, i) => `<tr data-i="${o.rows.indexOf(x)}" style="${o.onRow ? 'cursor:pointer' : ''}">${o.cols.map((c) => `<td>${c.f ? c.f(x) : esc(x[c.k])}</td>`).join('')}</tr>`).join('')}</table></div><div class="toolbar mt"><button class="btn sm o" id="pp" ${pg ? '' : 'disabled'}>السابق</button><span>${pg + 1} / ${pages}</span><button class="btn sm o" id="pn" ${pg < pages - 1 ? '' : 'disabled'}>التالي</button></div>`;
      const inp = $('#dq', el); inp.oninput = (e) => { q = e.target.value.toLowerCase(); pg = 0; const p = e.target.selectionStart; draw(); const n = $('#dq', el); n.focus(); n.setSelectionRange(p, p); };
      $$('[data-fk]', el).forEach((s) => (s.onchange = () => { flt[s.dataset.fk] = s.value; pg = 0; draw(); }));
      $$('[data-s]', el).forEach((h) => (h.onclick = () => { sd = sk === h.dataset.s ? -sd : 1; sk = h.dataset.s; draw(); }));
      $('#pp', el).onclick = () => { pg--; draw(); }; $('#pn', el).onclick = () => { pg++; draw(); };
      if (o.onRow) $$('tr[data-i]', el).forEach((tr) => (tr.onclick = (e) => { if (!e.target.closest('button,a,select,input')) o.onRow(o.rows[+tr.dataset.i]); }));
      if (o.after) o.after(el);
    }; draw();
  }
  const pill = (map, k) => `<span class="pill st-${k}">${esc(map[k] || k)}</span>`;

  /* ---------- generic CRUD for simple tables ---------- */
  async function crud(view, cfg) {
    const { data, error } = await sb.from(cfg.table).select(cfg.select || '*').order(cfg.order || 'created_at', { ascending: cfg.asc ?? false }); if (error) return fail(error);
    const rows = data || [];
    view.innerHTML = `<div class="tt"><h1>${cfg.title}</h1>${cfg.noAdd ? '' : '<button class="btn" id="add">+ إضافة</button>'}</div><div class="pnl" id="tb"></div>`;
    const edit = (row) => {
      const m = modal(`<h2>${row ? 'تعديل' : 'إضافة'} - ${cfg.title}</h2>${formHTML(cfg.fields, cfg.prep && row ? cfg.prep(row) : (row || cfg.defaults || {}))}<p class="sbar" style="display:flex;gap:8px;margin-top:14px"><button class="btn" id="sv">حفظ</button>${row && !cfg.noDelete ? '<button class="btn o" id="dl">حذف</button>' : ''}<button class="btn o" id="cx">إغلاق</button></p>`);
      initPick(m, cfg.fields); $('#cx', m).onclick = m.close;
      $('#sv', m).onclick = async () => { let v = readForm(cfg.fields, m); if (cfg.beforeSave) v = cfg.beforeSave(v, row); const miss = cfg.fields.find((f) => f.req && (v[f.k] === null || v[f.k] === undefined || String(v[f.k]).trim() === '')); if (miss) return toast('املأ حقل: ' + miss.l, true); const r = row ? await sb.from(cfg.table).update(v).eq(cfg.pk || 'id', row[cfg.pk || 'id']) : await sb.from(cfg.table).insert(v); if (r.error) return fail(r.error); toast('تم الحفظ'); m.close(); crud(view, cfg); };
      if (row && !cfg.noDelete) $('#dl', m).onclick = async () => { if (!confirm('تأكيد الحذف؟')) return; const r = await sb.from(cfg.table).delete().eq(cfg.pk || 'id', row[cfg.pk || 'id']); if (r.error) return fail(r.error); toast('تم الحذف'); m.close(); crud(view, cfg); };
    };
    dtable($('#tb'), { cols: cfg.cols, rows, onRow: edit, filters: cfg.filters, searchKeys: cfg.searchKeys });
    if (!cfg.noAdd) $('#add').onclick = () => edit(null);
  }

  /* ---------- TABS ---------- */
  const TABS = [
    ['home', 'الرئيسية', null], ['dashboard', 'لوحة الإحصائيات', 'reports'], ['orders', 'الطلبات', 'orders'], ['products', 'المنتجات', 'products'], ['categories', 'التصنيفات', 'products'],
    ['inventory', 'المخزون', 'stock'], ['warehouses', 'المخازن والفروع', 'stock'], ['customers', 'العملاء', 'customers'], ['coupons', 'الكوبونات والعروض', 'coupons'],
    ['shipping', 'الشحن', 'shipping'], ['reviews', 'التقييمات', 'products'], ['homepage', 'محتوى الصفحة الرئيسية', 'settings'], ['pages', 'الصفحات والسياسات (من نحن، الخصوصية...)', 'settings'], ['texts', 'نصوص الموقع (القوائم والأزرار والرسائل)', 'settings'], ['look', 'المظهر والألوان', 'settings'], ['links', 'روابط القوائم والفوتر', 'settings'], ['ai', 'تعليمات الذكاء الاصطناعي', 'settings'], ['chats', 'خدمة العملاء والمحادثات', 'chat'],
    ['assistant', 'مساعد الإدارة الذكي', 'owner'], ['whatsapp', 'إعدادات واتساب', 'settings'], ['reports', 'التقارير', 'reports'], ['settings', 'إعدادات المتجر', 'settings'],
    ['visitors', 'الزوار والتتبع', 'visitors'], ['users', 'المستخدمون والصلاحيات', 'owner'], ['audit', 'سجل العمليات', 'audit']
  ];
  const ICO = { dashboard: '📊', orders: '🧾', products: '👕', inventory: '📦', warehouses: '🏬', shipping: '🚚', reviews: '⭐', categories: '🗂', coupons: '🏷', customers: '👥', chats: '💬', assistant: '🤖', whatsapp: '📱', users: '🔑', visitors: '👁', audit: '📜', settings: '⚙️', homepage: '🏠', reports: '📈', home: '🏠', banners: '🖼', pages: '📄', automation: '⚡', look: '🎨', links: '🔗', ai: '🧠' };
  const lvl = (sec) => (role === 'owner' ? 'edit' : (perms && perms[sec]) || 'none');
  const allowed = (r) => !r || role === 'owner' || (r !== 'owner' && lvl(r) !== 'none');
  const V = {};

  const TILE = { dashboard: 'li', orders: 'li', products: 'li' };
  V.home = async (view) => {
    const tabs = TABS.filter((t) => t[0] !== 'home' && allowed(t[2])); const canO = allowed('orders');
    view.innerHTML = `<div class="hm"><div class="hsum" id="hs"></div><div class="tiles">${tabs.map((t) => `<a class="tile" href="#${t[0]}" data-tile="${t[0]}"><span class="ti">${ICO[t[0]] || '•'}</span><b>${esc(t[1])}</b><em class="tb" hidden></em></a>`).join('')}</div></div><div id="sohome"></div>`;
    soHome();
    if (!canO) return;
    try { const d0 = new Date(); d0.setHours(0, 0, 0, 0);
      const [np, td] = await Promise.all([sb.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'pending'), sb.from('orders').select('total,status').gte('created_at', d0.toISOString())]);
      const rows = (td.data || []), sales = rows.filter((x) => !['cancelled', 'returned'].includes(x.status)).reduce((a, x) => a + Number(x.total || 0), 0), pend = np.count || 0;
      $('#hs').innerHTML = `<a class="sc" href="#orders"><small>طلبات جديدة</small><b>${pend}</b></a><div class="sc"><small>مبيعات اليوم</small><b>${money(sales)}</b></div><div class="sc"><small>طلبات اليوم</small><b>${rows.length}</b></div>`;
      const bd = $('[data-tile="orders"] .tb', view); if (bd && pend) { bd.textContent = pend; bd.hidden = false; }
    } catch (e) { console.warn('home summary', e); }
  };

  V.dashboard = async (view) => {
    const s = await rpc('stats_summary', { p_days: 30 }); if (!s || s === true) { view.innerHTML = '<div class="pnl">لا توجد صلاحية لعرض الإحصائيات.</div>'; return; }
    const conv = s.funnel && s.funnel.ViewContent ? ((s.orders / s.funnel.ViewContent) * 100).toFixed(1) + '%' : 'غير متاح بعد';
    const card = (l, v) => `<div class="cd"><small>${l}</small><b>${v}</b></div>`;
    view.innerHTML = `<div class="tt"><h1>لوحة الإحصائيات (آخر 30 يوم)</h1></div><div class="cards">${card('إجمالي المبيعات', money(s.sales))}${card('عدد الطلبات', s.orders)}${card('طلبات جديدة (في الانتظار)', s.pending)}${card('طلبات مكتملة', s.delivered)}${card('طلبات ملغاة/مرتجعة', s.cancelled)}${card('عدد العملاء', s.customers)}${card('معدل التحويل', conv)}</div>
    <div class="pnl"><h3>المنتجات الأكثر مبيعاً</h3>${tbl(['المنتج', 'الكمية', 'الإيراد'], s.top_products.map((x) => [x.name, x.qty, money(x.revenue)]))}</div>
    <div class="pnl"><h3>مخزون منخفض</h3>${tbl(['المنتج', 'اللون', 'المقاس', 'المتاح'], s.low_stock.map((x) => [x.name_ar, x.color, x.size, x.available]))}</div>`;
  };
  const tbl = (h, rows) => rows.length ? `<table class="tbl"><tr>${h.map((x) => `<th>${x}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>` : '<p class="mut">لا توجد بيانات</p>';

  /* ---------- PRODUCTS ---------- */
  V.products = async (view) => {
    const [pr, cats, whs, stk] = await Promise.all([sb.from('products').select('*, product_images(*), product_variants(*)').order('created_at', { ascending: false }), sb.from('categories').select('id,name_ar,parent_id,active').order('sort'), sb.from('warehouses').select('id,name').eq('active', true), sb.from('stock').select('variant_id,warehouse_id,qty')]);
    if (pr.error) return fail(pr.error); const rows = pr.data.map((p) => ({ ...p, cat: (cats.data.find((c) => c.id === p.category_id) || {}).name_ar || '', img: (p.product_images.find((i) => i.is_main) || p.product_images[0] || {}).url }));
    view.innerHTML = `<div class="tt"><h1>المنتجات</h1><button class="btn" id="add">+ منتج جديد</button></div><div class="pnl" id="tb"></div>`;
    dtable($('#tb'), { rows, searchKeys: ['name_ar', 'name_en', 'sku', 'cat'], filters: [{ k: 'status', l: 'كل الحالات', opts: Object.entries(PST) }], onRow: (p) => edit(p),
      cols: [{ k: 'img', l: '', s: false, f: (p) => (p.img ? `<img src="${esc(p.img)}" style="width:44px;height:54px;object-fit:cover;border-radius:6px">` : '') }, { k: 'name_ar', l: 'الاسم' }, { k: 'sku', l: 'SKU' }, { k: 'cat', l: 'التصنيف' }, { k: 'price', l: 'السعر', f: (p) => money(p.price) }, { k: 'status', l: 'الحالة', f: (p) => pill(PST, p.status) }, { k: 'sold_count', l: 'مبيعات' }] });
    $('#add').onclick = () => edit(null);
    function edit(p) {
      const F = [{ k: 'name_ar', l: 'الاسم بالعربية' }, { k: 'name_en', l: 'الاسم بالإنجليزية' }, { k: 'desc_ar', l: 'الوصف بالعربية', t: 'textarea' }, { k: 'desc_en', l: 'الوصف بالإنجليزية', t: 'textarea' }, { k: 'features_ar', l: 'المميزات بالعربية (سطر لكل ميزة)', t: 'textarea' }, { k: 'features_en', l: 'المميزات بالإنجليزية (سطر لكل ميزة)', t: 'textarea' },
        { k: 'category_id', l: 'التصنيف الفرعي', t: 'select', o: [['', '-']].concat(cats.data.map((c) => [c.id, (c.parent_id ? '— ' : '') + c.name_ar])), nullable: true }, { k: 'sku', l: 'SKU (كود المنتج - اختياري)', nullable: true }, { k: 'price', l: 'السعر الحالي', t: 'number', step: '0.01' }, { k: 'old_price', l: 'السعر القديم (قبل الخصم)', t: 'number', step: '0.01' }, { k: 'status', l: 'الحالة', t: 'select', o: Object.entries(PST), def: 'draft' }, { k: 'featured', l: 'منتج مميز', t: 'checkbox' }, { k: 'slug', l: 'الرابط (slug)', nullable: true }];
      const badges = ['new', 'sale', 'best_seller']; let imgs = (p ? p.product_images : []).slice().sort((a, b) => a.sort - b.sort), vars = (p ? p.product_variants : []).map((v) => ({ ...v })), newImgs = [];
      const m = modal(`<h2>${p ? 'تعديل منتج' : 'منتج جديد'}</h2>${formHTML(F, p || {})}<p><b>الشارات:</b> ${badges.map((b) => `<label style="margin-inline-end:12px"><input type="checkbox" data-b="${b}" ${p && p.badges.includes(b) ? 'checked' : ''}> ${{ new: 'جديد', sale: 'خصم', best_seller: 'الأكثر مبيعاً' }[b]}</label>`).join('')}</p>
        <h3>الصور</h3><div class="imgs" id="im"></div><input type="file" accept="image/*" multiple id="up"><h3>الألوان والمقاسات والمخزون</h3><p class="mut">أضف لوناً، ثم علّم على المقاسات المتوفرة واكتب الكمية بجانب كل مقاس. كرر لكل لون.</p>
        <div class="toolbar"><label>المخزن: <select id="wh">${whs.data.map((w) => `<option value="${w.id}">${esc(w.name)}</option>`).join('')}</select></label></div><div id="vr"></div><button class="btn sm" id="av">+ إضافة لون</button>
        ${p && p.slug ? `<p class="mut">رابط صفحة الإعلان: <code>landing.html?p=${esc(p.slug)}</code></p>` : ''}
        <p class="sbar" style="display:flex;gap:8px;margin-top:14px"><button class="btn" id="sv">حفظ</button>${p ? '<button class="btn o" id="dl">حذف</button>' : ''}<button class="btn o" id="cx">إغلاق</button></p>`);
      const drawI = () => { $('#im', m).innerHTML = imgs.map((i, n) => i.col ? '' : `<div class="${i.is_main ? 'm' : ''}"><img src="${esc(i.url)}"><br><button class="btn sm o" data-mk="${n}">رئيسية</button><button class="btn sm o" data-up="${n}">↑</button><button class="btn sm o" data-rm="${n}">✕</button></div>`).join('');
        $$('[data-mk]', m).forEach((b) => (b.onclick = () => { imgs.forEach((i, n) => (i.is_main = n === +b.dataset.mk)); drawI(); })); $$('[data-up]', m).forEach((b) => (b.onclick = () => { const n = +b.dataset.up; if (n) { [imgs[n - 1], imgs[n]] = [imgs[n], imgs[n - 1]]; drawI(); } })); $$('[data-rm]', m).forEach((b) => (b.onclick = () => { imgs.splice(+b.dataset.rm, 1); drawI(); })); };
      const SZ = ['S', 'M', 'L', 'XL', 'XXL', '3XL'], KD = ['2', '4', '6', '8', '10', '12', '14'], FR = ['Free Size'];
      const stockOf = (id) => (stk.data || []).filter((x) => x.variant_id === id).reduce((a, x) => a + x.qty, 0);
      const cols = []; vars.forEach((v) => { let c = cols.find((x) => x.color === (v.color === '-' ? '' : v.color)); if (!c) { c = { color: v.color === '-' ? '' : v.color, sizes: {} }; cols.push(c); } const q = stockOf(v.id); c.sizes[v.size] = { on: true, id: v.id, sku: v.sku, q, orig: q }; if (v.color_hex && !c.hex) c.hex = v.color_hex; if (v.price !== null && v.price !== undefined && c.price === undefined) c.price = v.price; if (v.old_price !== null && v.old_price !== undefined && c.old === undefined) c.old = v.old_price; });
      imgs.forEach((i) => { if (i.color) { const c = cols.find((x) => x.color === i.color); if (c) i.col = c; } });
      if (!cols.length) cols.push({ color: '', sizes: {} });
      const cell = (i, s, c) => { const o = c.sizes[s], on = !!(o && o.on); return `<label class="sz1${on ? ' on' : ''}"><span><input type="checkbox" data-st="${i}|${esc(s)}" ${on ? 'checked' : ''}> ${esc(s)}</span><input type="number" inputmode="numeric" min="0" data-sq="${i}|${esc(s)}" value="${on ? (o.q || 0) : ''}" placeholder="الكمية" ${on ? '' : 'disabled'}></label>`; };
      const drawV = () => {
        $('#vr', m).innerHTML = cols.map((c, i) => { const hx = c.hex || HX[c.color.trim()] || '#888888'; const ci = imgs.filter((i) => i.col === c);
          const ex = Object.keys(c.sizes).filter((s) => ![...SZ, ...KD, ...FR].includes(s)); const kidOn = KD.some((s) => c.sizes[s] && c.sizes[s].on);
          return `<div class="vc"><div class="vh"><input data-cn="${i}" value="${esc(c.color)}" placeholder="اللون (مثال: أسود)"><button class="btn sm o" data-cx="${i}">حذف اللون</button></div><div class="vx"><label>لون الدائرة <input type="color" data-ch="${i}" value="${esc(hx)}"></label><label>السعر قبل الخصم لهذا اللون (اختياري)<input type="number" inputmode="decimal" min="0" data-co="${i}" value="${c.old === undefined || c.old === null ? '' : c.old}" placeholder="نفس السعر القديم للمنتج"></label><label>السعر الحالي لهذا اللون بعد الخصم (اختياري)<input type="number" inputmode="decimal" min="0" data-cp="${i}" value="${c.price === undefined || c.price === null ? '' : c.price}" placeholder="نفس سعر المنتج"></label></div><div class="cim">${ci.map((im) => `<div><img src="${esc(im.url)}"><button type="button" class="btn sm o" data-ci="${imgs.indexOf(im)}">✕</button></div>`).join('')}<label class="btn sm o upl">+ صور هذا اللون<input type="file" accept="image/*" multiple data-cu="${i}" hidden></label></div><div class="sz">${SZ.map((s) => cell(i, s, c)).join('')}${FR.map((s) => cell(i, s, c)).join('')}${ex.map((s) => cell(i, s, c)).join('')}</div><details ${kidOn ? 'open' : ''}><summary>مقاسات الأطفال</summary><div class="sz">${KD.map((s) => cell(i, s, c)).join('')}</div></details></div>`; }).join('');
        $$('[data-cn]', m).forEach((e) => (e.oninput = () => (cols[+e.dataset.cn].color = e.value)));
        $$('[data-ch]', m).forEach((e) => (e.oninput = () => (cols[+e.dataset.ch].hex = e.value)));
        $$('[data-co]', m).forEach((e) => (e.oninput = () => (cols[+e.dataset.co].old = e.value === '' ? undefined : +e.value))); $$('[data-cp]', m).forEach((e) => (e.oninput = () => (cols[+e.dataset.cp].price = e.value === '' ? undefined : +e.value)));
        $$('[data-ci]', m).forEach((b) => (b.onclick = () => { imgs.splice(+b.dataset.ci, 1); drawV(); }));
        $$('[data-cu]', m).forEach((e) => (e.onchange = async () => { await upl(e.files, cols[+e.dataset.cu]); drawV(); }));
        $$('[data-st]', m).forEach((e) => (e.onchange = () => { const [i, s] = e.dataset.st.split('|'), c = cols[+i]; if (!c.sizes[s]) c.sizes[s] = { on: false, q: 0 }; c.sizes[s].on = e.checked; const lb = e.closest('label'), q = $('[data-sq]', lb); lb.classList.toggle('on', e.checked); q.disabled = !e.checked; if (e.checked) { q.value = c.sizes[s].q || ''; q.focus(); } else q.value = ''; }));
        $$('[data-sq]', m).forEach((e) => (e.oninput = () => { const [i, s] = e.dataset.sq.split('|'); cols[+i].sizes[s].q = Math.max(0, parseInt(e.value, 10) || 0); }));
        $$('[data-cx]', m).forEach((b) => (b.onclick = () => { const c = cols[+b.dataset.cx]; if (Object.values(c.sizes).some((o) => o.id) && !confirm('حذف هذا اللون وكل مقاساته من المنتج؟')) return; cols.splice(+b.dataset.cx, 1); drawV(); })); };
      drawV.sync = () => {};
      const CC = { 'أسود': 'BLK', 'اسود': 'BLK', 'أبيض': 'WHT', 'ابيض': 'WHT', 'أحمر': 'RED', 'احمر': 'RED', 'أزرق': 'BLU', 'ازرق': 'BLU', 'أخضر': 'GRN', 'اخضر': 'GRN', 'رمادي': 'GRY', 'بيج': 'BEG', 'بني': 'BRN', 'كحلي': 'NVY', 'أصفر': 'YEL', 'اصفر': 'YEL', 'وردي': 'PNK', 'بنفسجي': 'PRP', 'برتقالي': 'ORG', 'ذهبي': 'GLD', 'فضي': 'SLV', 'زيتي': 'OLV', 'سماوي': 'SKY', 'عنابي': 'BRG', 'كاكي': 'KHK' };
      const HX = { 'أسود': '#111111', 'اسود': '#111111', 'أبيض': '#ffffff', 'ابيض': '#ffffff', 'أحمر': '#dc2626', 'احمر': '#dc2626', 'أزرق': '#2563eb', 'ازرق': '#2563eb', 'أخضر': '#16a34a', 'اخضر': '#16a34a', 'رمادي': '#6b7280', 'بيج': '#d6c3a1', 'بني': '#7c4a2d', 'كحلي': '#1e2a4a', 'أصفر': '#facc15', 'اصفر': '#facc15', 'وردي': '#f472b6', 'بنفسجي': '#7c3aed', 'برتقالي': '#f97316', 'ذهبي': '#d4a017', 'فضي': '#c0c0c0', 'زيتي': '#556b2f', 'سماوي': '#38bdf8', 'عنابي': '#7f1d1d', 'كاكي': '#8a7f55' };
      const colorCode = (c, i) => CC[c.trim()] || (c.trim().match(/[a-z0-9]/gi) || []).join('').toUpperCase().slice(0, 3) || 'C' + (i + 1);
      { const cs = $('#f_category_id', m), all = cats.data || [], mains = all.filter((c) => !c.parent_id && c.active), cur = p && p.category_id ? all.find((c) => c.id === p.category_id) : null, curMain = cur ? (cur.parent_id || cur.id) : '';
        const lab = cs.parentElement; lab.insertAdjacentHTML('beforebegin', `<label>التصنيف الرئيسي<select id="cm"><option value="">-</option>${mains.map((c) => `<option value="${c.id}" ${c.id === curMain ? 'selected' : ''}>${esc(c.name_ar)}</option>`).join('')}${cur && !mains.some((c) => c.id === curMain) ? `<option value="${curMain}" selected>${esc((all.find((c) => c.id === curMain) || {}).name_ar || '')} (معطل)</option>` : ''}</select></label>`);
        const fill = () => { const mv = $('#cm', m).value, subs = all.filter((c) => c.parent_id === mv && c.active), keep = cs.value; let o = '<option value="">-</option>'; if (mv) { const mc = all.find((c) => c.id === mv); if (!subs.length) o += `<option value="${mv}">${esc(mc ? mc.name_ar : '')}</option>`; else o += `<option value="${mv}">${esc(mc.name_ar)} (عام)</option>` + subs.map((c) => `<option value="${c.id}">${esc(c.name_ar)}</option>`).join(''); }
          if (cur && cur.parent_id === mv && !subs.some((c) => c.id === cur.id) && !cur.active) o += `<option value="${cur.id}">${esc(cur.name_ar)} (معطل)</option>`; cs.innerHTML = o; cs.value = [...cs.options].some((x) => x.value === (p && p.category_id && keep === '' ? p.category_id : keep)) ? (p && p.category_id && keep === '' ? p.category_id : keep) : ''; };
        $('#cm', m).onchange = () => { cs.value = ''; fill(); }; fill(); if (p && p.category_id) cs.value = p.category_id; }
      const sk0 = $('#f_sku', m); sk0.placeholder = 'يتولد تلقائياً'; sk0.parentElement.insertAdjacentHTML('beforeend', '<small class="mut" style="display:block;margin-top:4px">SKU هو كود داخلي للمنتج، مثل TZ-TSHIRT-BLK-M، بيساعدك في الجرد والبحث. سيبه فاضي وهيتولد تلقائياً لكل لون ومقاس.</small>');
      let trBusy = 0; [['name_ar', 'name_en'], ['desc_ar', 'desc_en'], ['features_ar', 'features_en']].forEach(([a, b]) => { const ea = $('#f_' + a, m), eb = $('#f_' + b, m); let touched = !!(p && p[b]), tm; eb.addEventListener('input', (e) => { if (e.isTrusted) touched = true; });
        ea.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(async () => { const t = ea.value.trim(); if (touched || !t) return; eb.placeholder = 'جاري الترجمة...'; let tx = ''; try { const ss = (await sb.auth.getSession()).data.session; const rr = await fetch(C.SUPABASE_URL + '/functions/v1/support-chat', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + ss.access_token }, body: JSON.stringify({ action: 'translate', text: t }) }); tx = (await rr.json()).text || ''; } catch (e) { console.warn('translate', e); } eb.placeholder = ''; if (tx && !touched) eb.value = tx; }, 800); }); });
      drawI(); drawV();
      $('#av', m).onclick = () => { cols.push({ color: '', sizes: {} }); drawV(); const l = $$('[data-cn]', m); l[l.length - 1].focus(); };
      const upl = async (files, col) => { for (const f of files) { const path = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${f.name.replace(/[^a-z0-9._-]/gi, '_')}`; toast('جاري رفع الصورة...'); const ff = await shrink(f); const r = await sb.storage.from('products').upload(path, ff, { contentType: ff.type }); if (r.error) { fail(r.error); continue; } const url = sb.storage.from('products').getPublicUrl(path).data.publicUrl; imgs.push({ url, is_main: !col && !imgs.some((x) => !x.col), sort: imgs.length, col }); } drawI(); };
      $('#up', m).onchange = async (e) => { await upl(e.target.files, null); };
      $('#cx', m).onclick = m.close;
      if (p) $('#dl', m).onclick = async () => { if (!confirm('حذف المنتج نهائياً؟ (الأفضل أرشفته)')) return; const r = await sb.from('products').delete().eq('id', p.id); if (r.error) return fail(r.error); toast('تم الحذف'); m.close(); V.products(view); };
      $('#sv', m).onclick = async () => {
        if (m.busy) return; const sb2 = $('#sv', m); m.busy = true; sb2.disabled = true; const oldTxt = sb2.textContent; sb2.textContent = 'جاري الحفظ...';
        try { await save(); } finally { m.busy = false; sb2.disabled = false; sb2.textContent = oldTxt; }
      };
      const save = async () => {
        const v = readForm(F, m); if (!v.name_en) v.name_en = v.name_ar; if (!v.name_ar || v.price === null) return toast('اكتب اسم المنتج والسعر', true);
        if (v.old_price !== null && v.old_price !== undefined && v.old_price <= v.price) v.old_price = null;
        if (!v.sku) v.sku = (p && p.sku) || 'TZ-' + ((v.name_en || '').toLowerCase().replace(/[^a-z0-9]+/g, '').toUpperCase().slice(0, 6) || 'PRD') + '-' + Math.floor(1000 + Math.random() * 9000); v.badges = $$('[data-b]:checked', m).map((x) => x.dataset.b); if (!v.slug) v.slug = (p && p.slug) || (slugify(v.name_en) || 'p') + '-' + Math.random().toString(36).slice(2, 6);
        const r = p ? await sb.from('products').update(v).eq('id', p.id).select().single() : await sb.from('products').insert(v).select().single(); if (r.error) return fail(r.error);
        const id = r.data.id; const keep = imgs.filter((i) => i.id).map((i) => i.id);
        if (p) { const del = p.product_images.filter((i) => !keep.includes(i.id)).map((i) => i.id); if (del.length) await sb.from('product_images').delete().in('id', del); }
        for (let n = 0; n < imgs.length; n++) { const i = imgs[n], row = { product_id: id, url: i.url, is_main: !!i.is_main && !i.col, sort: n, color: i.col ? (i.col.color.trim() || null) : null }; if (i.id) await sb.from('product_images').update(row).eq('id', i.id); else await sb.from('product_images').insert(row); }
        const wh = $('#wh', m).value; const nk = (x) => String(x || '').trim().replace(/\s+/g, ' ').toLowerCase(); { const seen = []; for (let ci = cols.length - 1; ci >= 0; ci--) { /* merge same-name colors (ignoring case/spaces) into the first one */ } const out = []; cols.forEach((c) => { const k = nk(c.color) || '-'; const f = out.find((o) => (nk(o.color) || '-') === k); if (!f) out.push(c); else { Object.entries(c.sizes).forEach(([sz, o]) => { if (!f.sizes[sz] || !f.sizes[sz].on) f.sizes[sz] = o; else if (o.on && o.id && !f.sizes[sz].id) f.sizes[sz].id = o.id; }); if (!f.hex && c.hex) f.hex = c.hex; if (f.old === undefined && c.old !== undefined) f.old = c.old; if (f.price === undefined && c.price !== undefined) f.price = c.price; } }); cols.length = 0; out.forEach((c) => cols.push(c)); } const kv = []; cols.forEach((c, i) => Object.entries(c.sizes).forEach(([sz, o]) => { if (o.on) kv.push({ id: o.id, color: c.color.trim() || '-', size: sz, hex: c.hex || HX[c.color.trim()] || null, price: c.price === undefined ? null : c.price, old: c.old === undefined ? null : c.old, sku: o.sku || (v.sku + '-' + colorCode(c.color, i) + '-' + sz.toUpperCase().replace(/\s+/g, '').replace('FREESIZE', 'FREE')), q: o.q || 0, orig: o.orig || 0 }); }));
        if (p) { const ids = kv.filter((x) => x.id).map((x) => x.id); const del = p.product_variants.filter((x) => !ids.includes(x.id)).map((x) => x.id); if (del.length) { const d = await sb.from('product_variants').delete().in('id', del); if (d.error) fail(d.error); } }
        const have = await sb.from('product_variants').select('id,color,size').eq('product_id', id); const byKey = {}; (have.data || []).forEach((r) => { byKey[r.color + '\u0001' + r.size] = r.id; });
        for (const x of kv) { const row = { product_id: id, color: x.color.trim() || '-', size: x.size.trim() || '-', sku: x.sku || null, color_hex: x.hex || null, price: x.price, old_price: x.old };
          const key = row.color + '\u0001' + row.size, exId = x.id || byKey[key]; let vid = exId;
          if (exId) { const u = await sb.from('product_variants').update(row).eq('id', exId); if (u.error) { fail(u.error); continue; } } else { const ins = await sb.from('product_variants').upsert(row, { onConflict: 'product_id,color,size' }).select().single(); if (ins.error) { fail(ins.error); continue; } vid = ins.data.id; }
          let cur = x.orig; if (!x.id) { const st0 = await sb.from('stock').select('qty').eq('variant_id', vid).eq('warehouse_id', wh).maybeSingle(); cur = st0.data ? st0.data.qty : 0; }
          if (x.q !== cur) await rpc('adjust_stock', { p_variant: vid, p_warehouse: wh, p_delta: x.q - cur, p_reason: x.id || exId ? 'adjust' : 'purchase' }); }
        toast('تم حفظ المنتج'); m.close(); V.products(view);
      };
    }
  };

  V.categories = async (view) => {
    const { data } = await sb.from('categories').select('id,name_ar').is('parent_id', null);
    return crud(view, { title: 'التصنيفات', table: 'categories', order: 'sort', asc: true, defaults: { active: true, sort: 0 },
      fields: [{ k: 'name_ar', l: 'الاسم بالعربية', req: true }, { k: 'name_en', l: 'الاسم بالإنجليزية (اختياري، يتولد تلقائياً)' }, { k: 'slug', l: 'الرابط (slug بالإنجليزية - اختياري)' }, { k: 'parent_id', l: 'التصنيف الأب (فارغ = تصنيف رئيسي)', t: 'select', o: [['', '-']].concat((data || []).map((c) => [c.id, c.name_ar])), nullable: true }, { k: 'sort', l: 'الترتيب', t: 'number', z: 0 }, { k: 'active', l: 'مفعّل', t: 'checkbox' }], beforeSave: (v) => { v.name_en = (v.name_en || '').trim() || v.name_ar; v.slug = (v.slug || '').trim() || (slugify(v.name_en) || 'c') + '-' + Math.random().toString(36).slice(2, 5); return v; },
      cols: [{ k: 'name_ar', l: 'الاسم' }, { k: 'name_en', l: 'English' }, { k: 'slug', l: 'slug' }, { k: 'sort', l: 'ترتيب' }, { k: 'active', l: 'مفعّل', f: (r) => (r.active ? '✓' : '✗') }] });
  };

  V.warehouses = (view) => crud(view, { title: 'المخازن والفروع', table: 'warehouses', order: 'priority', defaults: { active: true, priority: 0 }, noDelete: false,
    fields: [{ k: 'name', l: 'الاسم', req: true }, { k: 'address', l: 'العنوان', nullable: true }, { k: 'priority', l: 'أولوية الخصم (الأعلى يُخصم منه أولاً)', t: 'number', z: 0 }, { k: 'active', l: 'مفعّل', t: 'checkbox' }],
    cols: [{ k: 'name', l: 'الاسم' }, { k: 'address', l: 'العنوان' }, { k: 'priority', l: 'أولوية' }, { k: 'active', l: 'مفعّل', f: (r) => (r.active ? '✓' : '✗') }] });

  V.shipping = (view) => crud(view, { title: 'الشحن (سعر كل محافظة)', table: 'shipping_rates', pk: 'governorate', order: 'governorate', asc: true, noAdd: true, noDelete: true,
    fields: [{ k: 'governorate', l: 'المحافظة', ro: true }, { k: 'price', l: 'سعر الشحن', t: 'number', step: '0.01', z: 0 }, { k: 'eta_text', l: 'نص مدة التوصيل (يظهر للعميل، اتركه فارغاً لو غير محدد)', nullable: true }, { k: 'active', l: 'الشحن متاح لهذه المحافظة', t: 'checkbox' }],
    cols: [{ k: 'governorate', l: 'المحافظة' }, { k: 'price', l: 'السعر', f: (r) => money(r.price) }, { k: 'eta_text', l: 'المدة' }, { k: 'active', l: 'متاح', f: (r) => (r.active ? '✓' : '✗ (غير مفعل)') }] });

  V.coupons = async (view) => {
    const [c, p, cu] = await Promise.all([sb.from('categories').select('id,name_ar,parent_id').eq('active', true).order('sort'), sb.from('products').select('id,name_ar'), sb.from('profiles').select('id,full_name,phone')]);
    const status = (r) => !r.active ? 'معطّل (Disabled)' : (r.ends_at && new Date(r.ends_at) < new Date()) || (r.max_uses && r.used_count >= r.max_uses) ? 'منتهي (Expired)' : r.starts_at && new Date(r.starts_at) > new Date() ? 'مجدول' : 'فعّال (Active)';
    const F = [{ k: 'code', l: 'الكود', req: true }, { k: 'type', l: 'النوع', t: 'select', o: [['percentage', 'نسبة مئوية'], ['fixed', 'مبلغ ثابت'], ['bxgy', 'اشتري X واحصل على Y مجاناً'], ['free_shipping', 'شحن مجاني']] }, { k: 'value', l: 'القيمة (% أو مبلغ)', t: 'number', step: '0.01', z: 0 }, { k: 'buy_qty', l: 'اشتري (X)', t: 'number', z: 2 }, { k: 'get_qty', l: 'مجاناً (Y)', t: 'number', z: 1 }, { k: 'min_order', l: 'حد أدنى للطلب', t: 'number', step: '0.01', z: 0 }, { k: 'max_discount', l: 'أقصى قيمة خصم', t: 'number', step: '0.01' }, { k: 'max_uses', l: 'أقصى عدد استخدامات (فارغ = بلا حد)', t: 'number' }, { k: 'per_customer', l: 'مرات الاستخدام لكل عميل', t: 'number' }, { k: 'scope', l: 'ينطبق على', t: 'select', o: [['all', 'كل المنتجات'], ['category', 'تصنيفات محددة'], ['product', 'منتجات محددة']] }, { k: 'scope_cats', l: 'التصنيفات (لو اخترت تصنيفات)', t: 'multi', o: (c.data || []).map((x) => [x.id, (x.parent_id ? '— ' : '') + x.name_ar]) }, { k: 'scope_prods', l: 'المنتجات (لو اخترت منتجات)', t: 'multi', o: (p.data || []).map((x) => [x.id, x.name_ar]) }, { k: 'customer_ids', l: 'عملاء محددين (فارغ = الكل)', t: 'pick', o: (cu.data || []).map((x) => [x.id, ((x.full_name || '') + ' ' + (x.phone || '')).trim() || 'عميل بدون اسم (' + x.id.slice(0, 6) + ')']) }, { k: 'starts_at', l: 'يبدأ (تاريخ)', t: 'date' }, { k: 'ends_at', l: 'ينتهي (تاريخ)', t: 'date', end: true }, { k: 'active', l: 'مفعّل', t: 'checkbox' }, { k: 'note', l: 'ملاحظة', nullable: true }];
    return crud(view, { title: 'الكوبونات والعروض', table: 'coupons', fields: F, defaults: { active: true, type: 'percentage', min_order: 0, buy_qty: 2, get_qty: 1, scope: 'all', value: 0 },
      prep: (r) => ({ ...r, scope_cats: r.scope === 'category' ? r.scope_ids : [], scope_prods: r.scope === 'product' ? r.scope_ids : [] }),
      beforeSave: (v) => { v.scope_ids = v.scope === 'category' ? v.scope_cats : v.scope === 'product' ? v.scope_prods : []; delete v.scope_cats; delete v.scope_prods; v.code = String(v.code).trim().toUpperCase(); return v; },
      cols: [{ k: 'code', l: 'الكود' }, { k: 'type', l: 'النوع', f: (r) => ({ percentage: r.value + '%', fixed: money(r.value), bxgy: `اشتري ${r.buy_qty} واحصل على ${r.get_qty} مجاناً`, free_shipping: 'شحن مجاني' }[r.type]) }, { k: 'used_count', l: 'الاستخدام', f: (r) => r.used_count + (r.max_uses ? ' / ' + r.max_uses : '') }, { k: 'ends_at', l: 'ينتهي', f: (r) => dt(r.ends_at) }, { k: 'active', l: 'الحالة', s: false, f: (r) => `<span class="pill">${status(r)}</span>` }] });
  };

  { const _cp = V.coupons; V.coupons = async (view) => {
    await _cp(view);
    const draw = async () => {
      const [bo, pr] = await Promise.all([getSet('bundle_offer'), sb.from('products').select('id,name_ar,status').order('created_at', { ascending: false })]);
      const ids = bo.product_ids || [], end = bo.ends_at ? String(bo.ends_at).slice(0, 10) : '';
      const box = document.createElement('div'); box.className = 'pnl'; box.id = 'bo-panel';
      box.innerHTML = `<h3>عرض الكمية (اشتري عدد بسعر ثابت)</h3><p class="mut">مثال: اشتري 2 بـ 500 بدل 700. العرض بيتطبق تلقائي في السلة والدفع على المنتجات المختارة، من غير كود. الشحن المجاني بيتحسب على إجمالي الطلب بعد الخصم.</p><label class="ck" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="bo-a" ${bo.active ? 'checked' : ''}> تشغيل العرض</label><label style="display:block;margin:10px 0">عدد القطع في العرض<input style="display:block;width:100%;margin-top:4px" id="bo-q" type="number" min="2" value="${esc(bo.qty || 2)}"></label><label style="display:block;margin:10px 0">سعر المجموعة (ج.م)<input style="display:block;width:100%;margin-top:4px" id="bo-p" type="number" min="0" step="0.01" value="${esc(bo.bundle_price || '')}"></label><label style="display:block;margin:10px 0">شحن مجاني لو الطلب بعد الخصم أكبر من (ج.م، فارغ = من غير شحن مجاني)<input style="display:block;width:100%;margin-top:4px" id="bo-f" type="number" min="0" step="0.01" value="${esc(bo.free_ship_over || '')}"></label><label style="display:block;margin:10px 0">ينتهي يوم (فارغ = من غير نهاية)<input style="display:block;width:100%;margin-top:4px" id="bo-e" type="date" value="${esc(end)}"></label><b>المنتجات في العرض</b><div id="bo-l" style="margin:8px 0;display:grid;gap:6px">${(pr.data || []).map((x) => `<label class="ck" style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-bp="${x.id}" ${ids.includes(x.id) ? 'checked' : ''}> ${esc(x.name_ar)} ${x.status === 'active' ? '' : '<small class="mut">(' + esc(x.status) + ')</small>'}</label>`).join('')}</div><div style="margin-top:12px"><button class="btn" id="bo-s">حفظ العرض</button></div>`;
      view.insertBefore(box, view.firstChild);
      box.querySelector('#bo-s').onclick = async () => {
        const e = box.querySelector('#bo-e').value, v = { active: box.querySelector('#bo-a').checked, qty: Math.max(2, +box.querySelector('#bo-q').value || 2), bundle_price: +box.querySelector('#bo-p').value || 0, product_ids: [...box.querySelectorAll('[data-bp]')].filter((x) => x.checked).map((x) => x.dataset.bp) };
        const f = box.querySelector('#bo-f').value; if (f !== '') v.free_ship_over = +f; if (e) v.ends_at = e + 'T23:59:59+02:00';
        if (v.active && !v.bundle_price) return toast('اكتب سعر المجموعة', true);
        await putSet('bundle_offer', v);
      };
    };
    await draw();
    new MutationObserver(() => { if (/coupons/.test(location.hash) && !view.querySelector('#bo-panel') && !view._boBusy) { view._boBusy = true; draw().finally(() => { view._boBusy = false; }); } }).observe(view, { childList: true });
  }; }

  /* ---------- INVENTORY ---------- */
  V.inventory = async (view) => {
    const [vr, wh, st, mv] = await Promise.all([sb.from('product_variants').select('id,color,size,products(name_ar,sku)').order('product_id'), sb.from('warehouses').select('id,name,active').order('priority', { ascending: false }), sb.from('stock').select('*'), sb.from('stock_movements').select('*, product_variants(color,size,products(name_ar)), warehouses(name)').order('at', { ascending: false }).limit(200)]);
    if (vr.error) return fail(vr.error); const W = wh.data || [], th = 3;
    const rows = (vr.data || []).map((v) => { const r = { id: v.id, name: (v.products || {}).name_ar || '', sku: (v.products || {}).sku || '', color: v.color, size: v.size, total: 0 }; W.forEach((w) => { const s = (st.data || []).find((x) => x.variant_id === v.id && x.warehouse_id === w.id); r['w_' + w.id] = s ? s.qty : 0; r.total += r['w_' + w.id]; }); return r; });
    view.innerHTML = `<div class="tt"><h1>المخزون</h1></div><div class="pnl" id="tb"></div><div class="pnl"><h3>سجل حركة المخزون (آخر 200)</h3><div id="mv"></div></div>`;
    dtable($('#tb'), { rows, searchKeys: ['name', 'sku', 'color', 'size'], filters: [{ k: 'low', l: 'الكل', opts: [['1', 'منخفض المخزون']] }].slice(0, 0),
      cols: [{ k: 'name', l: 'المنتج' }, { k: 'color', l: 'اللون' }, { k: 'size', l: 'المقاس' }].concat(W.map((w) => ({ k: 'w_' + w.id, l: w.name }))).concat([{ k: 'total', l: 'الإجمالي', f: (r) => (r.total <= th ? `<b style="color:#b91c1c">${r.total} ⚠</b>` : r.total) }, { k: 'id', l: '', s: false, f: (r) => `<button class="btn sm" data-adj="${r.id}">تعديل</button> <button class="btn sm o" data-tr="${r.id}">تحويل</button>` }]),
      after: (el) => { $$('[data-adj]', el).forEach((b) => (b.onclick = () => adj(rows.find((r) => r.id === b.dataset.adj)))); $$('[data-tr]', el).forEach((b) => (b.onclick = () => tr(rows.find((r) => r.id === b.dataset.tr)))); } });
    const REASON = { purchase: 'توريد', adjust: 'تسوية', sale: 'بيع', return: 'مرتجع', cancel: 'إلغاء طلب', transfer_in: 'تحويل وارد', transfer_out: 'تحويل صادر' };
    $('#mv').innerHTML = tbl(['الوقت', 'المنتج', 'المخزن', 'قبل', 'بعد', 'الفرق', 'السبب'], (mv.data || []).map((m) => [dt(m.at), ((m.product_variants || {}).products || {}).name_ar + ' ' + ((m.product_variants || {}).color || '') + '/' + ((m.product_variants || {}).size || ''), (m.warehouses || {}).name, m.qty_before, m.qty_after, m.delta, REASON[m.reason] || m.reason]));
    const wopts = W.filter((w) => w.active).map((w) => `<option value="${w.id}">${esc(w.name)}</option>`).join('');
    function adj(r) { const m = modal(`<h2>تعديل مخزون: ${esc(r.name)} ${esc(r.color)}/${esc(r.size)}</h2><div class="fg"><label>المخزن<select id="aw">${wopts}</select></label><label>الكمية (موجب للإضافة، سالب للخصم)<input type="number" id="ad" value="1"></label><label>السبب<select id="ar"><option value="purchase">توريد</option><option value="adjust">تسوية جرد</option><option value="return">مرتجع</option></select></label></div><p><button class="btn" id="go">تنفيذ</button> <button class="btn o" id="cx">إغلاق</button></p>`); $('#cx', m).onclick = m.close; $('#go', m).onclick = async () => { const d = parseInt($('#ad', m).value, 10); if (!d) return toast('اكتب كمية', true); if (await rpc('adjust_stock', { p_variant: r.id, p_warehouse: $('#aw', m).value, p_delta: d, p_reason: $('#ar', m).value })) { toast('تم'); m.close(); V.inventory(view); } }; }
    function tr(r) { const m = modal(`<h2>تحويل بين المخازن: ${esc(r.name)} ${esc(r.color)}/${esc(r.size)}</h2><div class="fg"><label>من<select id="tf">${wopts}</select></label><label>إلى<select id="tt2">${wopts}</select></label><label>الكمية<input type="number" min="1" id="tq" value="1"></label></div><p><button class="btn" id="go">تحويل</button> <button class="btn o" id="cx">إغلاق</button></p>`); $('#cx', m).onclick = m.close; $('#go', m).onclick = async () => { if (await rpc('transfer_stock', { p_variant: r.id, p_from: $('#tf', m).value, p_to: $('#tt2', m).value, p_qty: parseInt($('#tq', m).value, 10) })) { toast('تم التحويل'); m.close(); V.inventory(view); } }; }
  };

  /* ---------- WHATSAPP (manual send with prefilled message; official API can be added later) ---------- */
  let WA = null;
  const waPhone = (p) => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('0')) d = '20' + d.slice(1); return d; };
  const waText = (tpl, o) => (tpl.ar || '').replace(/\{(\w+)\}/g, (_, k) => ({ name: o.customer_name, order_no: o.order_no, total: o.total, phone: o.phone, gov: o.governorate, address: o.address, items: (o.order_items || []).map((i) => `${i.name} ${i.color && i.color !== '-' ? i.color : ''} ${i.size && i.size !== '-' ? i.size : ''} x${i.qty}`.replace(/\s+/g, ' ')).join('، ') }[k] ?? ''));
  async function loadWA() { const r = await sb.from('settings').select('value').eq('key', 'whatsapp').maybeSingle(); WA = (r.data && r.data.value) || { enabled: true, templates: {} }; return WA; }
  const WEV = { order_confirm: 'تأكيد الطلب', processing: 'بدء التجهيز', shipped: 'الشحن', delivered: 'التسليم', cancelled: 'الإلغاء', support: 'استلام طلب دعم' };

  /* ---------- ORDERS ---------- */
  const nph = (p) => String(p || '').replace(/\D/g, '').slice(-10);
  const custOrders = (rows, ph) => { const k = nph(ph); return k.length >= 9 ? rows.filter((x) => nph(x.phone) === k || nph(x.phone2) === k) : []; };
  const custBadge = (rows, ph, min = 2) => { const n = custOrders(rows, ph).length; return n >= min ? `<button type="button" class="btn sm" data-cust="${esc(nph(ph))}" style="background:#b8f43c;color:#000;border-color:#b8f43c;margin-inline-start:6px">عميل عائد ×${n}</button>` : ''; };
  const custModal = (rows, k) => {
    const os = rows.filter((x) => nph(x.phone) === k || nph(x.phone2) === k).sort((a, b) => new Date(b.created_at) - new Date(a.created_at)); if (!os.length) return;
    const valid = os.filter((x) => !['cancelled', 'returned'].includes(x.status)), life = valid.reduce((a, b) => a + +b.total, 0);
    const addrs = [...new Set(os.map((x) => [x.governorate, x.city, x.address].filter(Boolean).join(' - ')))];
    const names = [...new Set(os.map((x) => x.customer_name))];
    const m = modal(`<h2>${esc(names[0])} <small class="mut">${esc(os[0].phone)}</small></h2>
      ${names.length > 1 ? `<p><small class="mut">أسماء أخرى: ${esc(names.slice(1).join('، '))}</small></p>` : ''}
      <p>عدد الطلبات: <b>${os.length}</b> | إجمالي المشتريات (بدون الملغي والمرتجع): <b>${money(life)}</b> | تم التسليم: <b>${os.filter((x) => x.status === 'delivered').length}</b> | ملغي: <b>${os.filter((x) => x.status === 'cancelled').length}</b> | مرتجع: <b>${os.filter((x) => x.status === 'returned').length}</b></p>
      <h3>العناوين</h3><ul>${addrs.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>
      <h3>كل الطلبات</h3>${tbl(['رقم', 'التاريخ', 'القطع', 'الإجمالي', 'الحالة'], os.map((x) => ['#' + x.order_no, dt(x.created_at), (x.order_items || []).reduce((a, b) => a + b.qty, 0), money(x.total), ST[x.status]]))}
      <p><button class="btn o" id="cxc">إغلاق</button></p>`); $('#cxc', m).onclick = m.close;
  };
  const SRC = { messenger: 'ماسنجر', whatsapp: 'واتساب', phone: 'اتصال هاتفي', other: 'أخرى' };
  const manualOrder = async (done, allRows) => {
    const [pr, sh] = await Promise.all([sb.from('products').select('id,name_ar,price,status,product_variants(id,color,size,price)').eq('status', 'active').order('name_ar'), sb.from('shipping_rates').select('governorate,price').eq('active', true)]);
    if (pr.error) return fail(pr.error); if (sh.error) return fail(sh.error);
    const prods = pr.data.filter((x) => x.product_variants.length), rates = Object.fromEntries(sh.data.map((x) => [x.governorate, +x.price]));
    const m = modal(`<h2>طلب جديد يدوي</h2>
      <div class="fg"><label>اسم العميل</label><input id="mn"></div>
      <div class="fg"><label>الهاتف (اختياري للتسجيل السريع)</label><input id="mp" inputmode="tel" placeholder="01XXXXXXXXX"><span id="mret"></span></div>
      <div class="fg"><label>هاتف تاني (اختياري)</label><input id="mp2" inputmode="tel"></div>
      <div class="fg"><label>المحافظة (اختياري)</label><select id="mg"><option value="">بدون محافظة</option>${Object.keys(rates).map((g) => `<option>${esc(g)}</option>`).join('')}</select></div>
      <div class="fg"><label>المدينة / المنطقة (اختياري)</label><input id="mc"></div>
      <div class="fg"><label>العنوان (اختياري)</label><input id="ma"></div>
      <div class="fg"><label>مصدر الطلب</label><select id="ms">${Object.entries(SRC).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
      <h3>المنتجات</h3><div id="mi"></div><p><button type="button" class="btn sm o" id="madd">+ إضافة منتج</button></p>
      <div class="fg"><label>الشحن بالجنيه (بيتحسب من المحافظة وتقدر تعدله)</label><input id="msh" inputmode="decimal" value="0"></div>
      <div class="fg"><label>حالة الطلب</label><select id="mst"><option value="pending">في انتظار التأكيد</option><option value="confirmed">تم التأكيد</option><option value="processing">قيد التجهيز</option><option value="shipped">تم الشحن</option><option value="delivered">تم التسليم</option></select></div>
      <div class="fg"><label><input type="checkbox" id="mpd"> تم الدفع</label></div>
      <div class="fg"><label>خصم بالجنيه (اختياري)</label><input id="md" inputmode="decimal" value="0"></div>
      <div class="fg"><label>ملاحظات (اختياري)</label><input id="mt"></div>
      <p id="mtot" style="font-weight:700"></p>
      <p><button class="btn" id="msv">حفظ الطلب</button> <button class="btn o" id="mcx">إلغاء</button></p>`);
    const items = $('#mi', m);
    const addRow = () => {
      const d = document.createElement('div'); d.className = 'mrow'; d.style.cssText = 'border:1px solid #ddd;border-radius:10px;padding:8px;margin-bottom:8px;display:grid;gap:6px';
      d.innerHTML = `<select class="pp">${prods.map((x) => `<option value="${x.id}">${esc(x.name_ar)} - ${money(x.price)}</option>`).join('')}</select><div style="display:flex;gap:6px"><select class="pc"></select><select class="pz"></select><input class="pq" type="number" min="1" value="1" style="width:70px"></div><label style="font-size:.85em">سعر القطعة (تقدر تعدله)<input class="pu" type="number" min="0" step="any" inputmode="decimal"></label><button type="button" class="btn sm o rm">حذف المنتج</button>`;
      items.appendChild(d); fill(d); d.querySelector('.rm').onclick = () => { d.remove(); calc(); };
    };
    const fill = (d) => { const pd = prods.find((x) => x.id === d.querySelector('.pp').value), cs = [...new Set(pd.product_variants.map((v) => v.color))]; d.querySelector('.pc').innerHTML = cs.map((c) => `<option>${esc(c)}</option>`).join(''); fillSz(d); };
    const fillSz = (d) => { const pd = prods.find((x) => x.id === d.querySelector('.pp').value), c = d.querySelector('.pc').value; d.querySelector('.pz').innerHTML = pd.product_variants.filter((v) => v.color === c).map((v) => `<option value="${v.id}">${esc(v.size)}</option>`).join(''); defPrice(d); };
    const defPrice = (d) => { const pd = prods.find((x) => x.id === d.querySelector('.pp').value), v = pd.product_variants.find((x) => x.id === d.querySelector('.pz').value); d.querySelector('.pu').value = v && v.price !== null && v.price !== undefined ? +v.price : +pd.price; calc(); };
    const calc = () => { let sub = 0; $$('.mrow', m).forEach((d) => { sub += (+d.querySelector('.pu').value || 0) * (+d.querySelector('.pq').value || 0); }); const sp = +$('#msh', m).value || 0, ds = +$('#md', m).value || 0; $('#mtot', m).innerHTML = `المنتجات: ${money(sub)} | الشحن: ${money(sp)} | الخصم: ${money(ds)} | <b>الإجمالي: ${money(sub - ds + sp)}</b>`; };
    items.addEventListener('change', (e) => { const d = e.target.closest('.mrow'); if (!d) return; if (e.target.classList.contains('pp')) fill(d); else if (e.target.classList.contains('pc')) fillSz(d); else if (e.target.classList.contains('pz')) defPrice(d); else calc(); });
    items.addEventListener('input', calc); $('#mg', m).onchange = () => { $('#msh', m).value = rates[$('#mg', m).value] || 0; calc(); }; $('#msh', m).oninput = calc; $('#md', m).oninput = calc;
    $('#mp', m).oninput = () => { $('#mret', m).innerHTML = custBadge(allRows || [], $('#mp', m).value, 1); };
    m.addEventListener('click', (e) => { const b = e.target.closest('[data-cust]'); if (b) custModal(allRows || [], b.dataset.cust); });
    $('#madd', m).onclick = addRow; addRow();
    $('#mcx', m).onclick = m.close;
    $('#msv', m).onclick = async () => {
      const its = $$('.mrow', m).map((d) => ({ variant_id: d.querySelector('.pz').value, qty: +d.querySelector('.pq').value, unit_price: +d.querySelector('.pu').value }));
      if (!its.length) return toast('أضف منتج واحد على الأقل', true);
      const r = await rpc('admin_create_order', { p: { name: $('#mn', m).value, phone: $('#mp', m).value, phone2: $('#mp2', m).value, shipping: +$('#msh', m).value || 0, status: $('#mst', m).value, paid: $('#mpd', m).checked, governorate: $('#mg', m).value, city: $('#mc', m).value, address: $('#ma', m).value, source: $('#ms', m).value, discount: +$('#md', m).value || 0, notes: $('#mt', m).value, items: its } });
      if (r && r.order_no) { toast('تم إنشاء الطلب #' + r.order_no); m.close(); done(); }
    };
  };
  V.orders = async (view) => {
    const [r, wa] = await Promise.all([sb.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }).limit(1000), loadWA()]); if (r.error) return fail(r.error);
    const rows = r.data.map((o) => ({ ...o, items_n: o.order_items.reduce((a, b) => a + b.qty, 0), no: String(o.order_no) }));
    view.innerHTML = `<div class="tt"><h1>الطلبات</h1>${lvl('orders') === 'edit' ? '<button class="btn" id="mno">+ طلب جديد يدوي</button>' : ''}</div><div class="pnl" id="tb"></div>`;
    if ($('#mno', view)) $('#mno', view).onclick = () => manualOrder(() => V.orders(view), rows);
    dtable($('#tb'), { rows, searchKeys: ['no', 'customer_name', 'phone', 'phone2'], filters: [{ k: 'status', l: 'كل الحالات', opts: Object.entries(ST) }], onRow: open,
      cols: [{ k: 'order_no', l: 'رقم' , f: (o) => '#' + o.order_no }, { k: 'x', l: 'سريع', f: (o) => `<span class="qa"><button class="btn sm" data-qwa="${o.id}" style="background:#25d366;border-color:#25d366" title="رسالة تأكيد واتساب">واتساب</button><a class="btn sm o" data-qin="1" target="_blank" href="../invoice-next.html?o=${o.id}&f=a4">فاتورة</a></span>` }, { k: 'created_at', l: 'التاريخ', f: (o) => dt(o.created_at) }, { k: 'customer_name', l: 'العميل', f: (o) => esc(o.customer_name) + custBadge(rows, o.phone) }, { k: 'phone', l: 'الهاتف' }, { k: 'governorate', l: 'المحافظة' }, { k: 'items_n', l: 'قطع' }, { k: 'total', l: 'الإجمالي', f: (o) => money(o.total) }, { k: 'status', l: 'الحالة', f: (o) => pill(ST, o.status) }] });
    view.addEventListener('click', (e) => { const c = e.target.closest('[data-cust]'); if (c) { e.stopPropagation(); custModal(rows, c.dataset.cust); } }, true);
    view.addEventListener('click', async (e) => { const b = e.target.closest('[data-qwa]'), a = e.target.closest('[data-qin]'); if (a) { e.stopPropagation(); return; } if (!b) return; e.stopPropagation(); const o = rows.find((x) => x.id === b.dataset.qwa); const tpl = (WA.templates || {}).order_confirm; if (!WA.enabled || !tpl || !tpl.on) return toast('رسالة التأكيد متوقفة من إعدادات واتساب', true); const text = waText(tpl, o); window.open(`https://wa.me/${waPhone(o.phone)}?text=${encodeURIComponent(text)}`, '_blank'); await sb.from('wa_log').insert({ order_id: o.id, phone: waPhone(o.phone), event: 'order_confirm', body: text, mode: 'manual', status: 'opened', actor: me.id }); }, true);
    async function open(o) {
      const h = await sb.from('order_status_log').select('*').eq('order_id', o.id).order('at');
      const m = modal(`<h2>طلب #${o.order_no} ${pill(ST, o.status)}</h2><p><b>${esc(o.customer_name)}</b> - ${esc(o.phone)}${o.phone2 ? ' / ' + esc(o.phone2) : ''} ${custBadge(rows, o.phone)}${o.is_paid ? ' <span class="pill">مدفوع</span>' : ''}${o.order_source && o.order_source !== 'web' ? ' <span class="pill">من ' + (SRC[o.order_source] || o.order_source) + ' (يدوي)</span>' : ''}<br>${esc([o.governorate, o.city, o.address].filter(Boolean).join(' - '))}<br><small class="mut">${esc(o.notes || '')}</small></p>
        ${tbl(['المنتج', 'اللون', 'المقاس', 'الكمية', 'السعر', 'الإجمالي'], o.order_items.map((i) => [i.name, i.color, i.size, i.qty, money(i.unit_price), money(i.unit_price * i.qty)]))}
        <p>المنتجات: ${money(o.subtotal)} | الخصم${o.coupon_code ? ' (' + esc(o.coupon_code) + ')' : ''}: ${money(o.discount)} | الشحن: ${money(o.shipping)} | <b>الإجمالي: ${money(o.total)}</b> | الدفع: عند الاستلام</p>
        <div class="toolbar"><select id="ns">${Object.entries(ST).map(([k, v]) => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${v}</option>`).join('')}</select><input id="nn" placeholder="ملاحظة (اختياري)"><button class="btn sm" id="us">تغيير الحالة</button></div>
        <div class="toolbar"><a class="btn sm o" target="_blank" href="../invoice-next.html?o=${o.id}&f=a4">فاتورة A4 (تعديل وطباعة)</a><a class="btn sm o" target="_blank" href="../invoice-next.html?o=${o.id}&f=receipt">إيصال صغير (تعديل وطباعة)</a><select id="wt">${Object.entries(WEV).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select><button class="btn sm" id="wsend" style="background:#25d366;border-color:#25d366">واتساب للعميل</button></div>
        <h3>سجل الحالات</h3>${tbl(['الوقت', 'من', 'إلى', 'بواسطة', 'ملاحظة'], (h.data || []).map((x) => [dt(x.at), ST[x.from_status] || '', ST[x.to_status], x.actor_email || 'النظام', x.note || '']))}
        <p><button class="btn o" id="cx">إغلاق</button> ${lvl('orders_delete') === 'edit' ? '<button class="btn o" id="delo" style="color:#c00;border-color:#c00">حذف الطلب نهائياً</button>' : ''}</p>`);
      $('#cx', m).onclick = m.close; m.addEventListener('click', (e) => { const b = e.target.closest('[data-cust]'); if (b) custModal(rows, b.dataset.cust); });
      if ($('#delo', m)) $('#delo', m).onclick = async () => { const back = !['cancelled', 'returned'].includes(o.status); if (!confirm('حذف الطلب #' + o.order_no + ' (' + o.customer_name + ') نهائياً؟' + (back ? '\nهيتم إرجاع المخزون.' : '') + '\nلا يمكن التراجع.')) return; if (await rpc('delete_order', { p_order: o.id })) { toast('تم حذف الطلب'); m.close(); V.orders(view); } };
      $('#us', m).onclick = async () => { const ns = $('#ns', m).value; if (['cancelled', 'returned'].includes(ns) && !confirm('سيتم إرجاع المخزون. تأكيد؟')) return; if (await rpc('set_order_status', { p_order: o.id, p_status: ns, p_note: $('#nn', m).value || null })) { toast('تم تحديث الحالة'); m.close(); V.orders(view); } };
      $('#wsend', m).onclick = async () => { const ev = $('#wt', m).value, tpl = (WA.templates || {})[ev]; if (!WA.enabled) return toast('واتساب متوقف من الإعدادات', true); if (!tpl || !tpl.on) return toast('هذه الرسالة متوقفة في إعدادات واتساب', true); const text = waText(tpl, o); window.open(`https://wa.me/${waPhone(o.phone)}?text=${encodeURIComponent(text)}`, '_blank'); await sb.from('wa_log').insert({ order_id: o.id, phone: waPhone(o.phone), event: ev, body: text, mode: 'manual', status: 'opened', actor: me.id }); toast('اتفتح واتساب بالرسالة جاهزة. اضغط إرسال هناك.'); };
    }
  };

  V.customers = async (view) => {
    const [p, o] = await Promise.all([sb.from('profiles').select('*').order('created_at', { ascending: false }), sb.from('orders').select('user_id,total,status')]); if (p.error) return fail(p.error);
    const rows = p.data.map((c) => { const mine = (o.data || []).filter((x) => x.user_id === c.id); return { ...c, n: mine.length, spent: mine.filter((x) => !['cancelled', 'returned'].includes(x.status)).reduce((a, b) => a + +b.total, 0) }; });
    view.innerHTML = `<div class="tt"><h1>العملاء</h1></div><div class="pnl" id="tb"></div><p class="mut">يظهر هنا العملاء أصحاب الحسابات. طلبات الضيوف تظهر في تبويب الطلبات.</p>`;
    dtable($('#tb'), { rows, searchKeys: ['full_name', 'phone'], cols: [{ k: 'full_name', l: 'الاسم' }, { k: 'phone', l: 'الهاتف' }, { k: 'created_at', l: 'تاريخ التسجيل', f: (c) => dt(c.created_at) }, { k: 'n', l: 'عدد الطلبات' }, { k: 'spent', l: 'إجمالي الإنفاق', f: (c) => money(c.spent) }] });
  };

  V.reviews = async (view) => {
    const r = await sb.from('reviews').select('*, products(name_ar)').order('created_at', { ascending: false }); if (r.error) return fail(r.error);
    const RS = { pending: 'بانتظار الموافقة', approved: 'معتمد', rejected: 'مرفوض' };
    const rows = r.data.map((x) => ({ ...x, pname: (x.products || {}).name_ar }));
    view.innerHTML = `<div class="tt"><h1>التقييمات</h1></div><div class="pnl" id="tb"></div>`;
    dtable($('#tb'), { rows, searchKeys: ['pname', 'author_name', 'body'], filters: [{ k: 'status', l: 'كل الحالات', opts: Object.entries(RS) }],
      cols: [{ k: 'pname', l: 'المنتج' }, { k: 'author_name', l: 'العميل' }, { k: 'rating', l: 'التقييم', f: (x) => '★'.repeat(x.rating) }, { k: 'body', l: 'التعليق' }, { k: 'status', l: 'الحالة', f: (x) => `<span class="pill">${RS[x.status]}</span>` }, { k: 'id', l: '', s: false, f: (x) => `<button class="btn sm" data-a="${x.id}">اعتماد</button> <button class="btn sm o" data-r="${x.id}">رفض</button>` }],
      after: (el) => { const go = async (id, s) => { if (await rpc('moderate_review', { p_id: id, p_status: s })) { toast('تم'); V.reviews(view); } }; $$('[data-a]', el).forEach((b) => (b.onclick = () => go(b.dataset.a, 'approved'))); $$('[data-r]', el).forEach((b) => (b.onclick = () => go(b.dataset.r, 'rejected'))); } });
  };

  /* ---------- SETTINGS (store, homepage, pixel, automation switches) ---------- */
  async function getSet(k) { const r = await sb.from('settings').select('value').eq('key', k).maybeSingle(); return (r.data && r.data.value) || {}; }
  async function putSet(k, v) { const r = await sb.from('settings').upsert({ key: k, value: v, updated_at: new Date().toISOString() }); if (r.error) return fail(r.error); toast('تم الحفظ'); return true; }
  V.settings = async (view) => {
    const [st, me2, au] = await Promise.all([getSet('store'), getSet('meta'), getSet('automation')]);
    const FS = [{ k: 'name_ar', l: 'اسم المتجر (عربي)' }, { k: 'name_en', l: 'اسم المتجر (English)' }, { k: 'tagline_ar', l: 'الشعار (عربي)' }, { k: 'tagline_en', l: 'الشعار (English)' }, { k: 'email', l: 'البريد' }, { k: 'whatsapp', l: 'واتساب (بصيغة دولية بدون +، مثال 201031647284)' }, { k: 'facebook', l: 'رابط فيسبوك' }, { k: 'instagram', l: 'رابط انستجرام' }, { k: 'tiktok', l: 'رابط تيك توك' }, { k: 'youtube', l: 'رابط يوتيوب' }, { k: 'announcement_ar', l: 'شريط الإعلانات (عربي، فارغ = مخفي)' }, { k: 'announcement_en', l: 'شريط الإعلانات (English)' }, { k: 'marquee_ar', l: 'الشريط المتحرك (عربي) - افصل بين الجمل بعلامة |', t: 'textarea', w: true }, { k: 'marquee_en', l: 'Moving strip (English) - separate phrases with |', t: 'textarea', w: true }, { k: 'seo_suffix', l: 'اسم الموقع في عنوان التاب (مثال: TOP ZERO)' }, { k: 'seo_desc_ar', l: 'وصف الموقع لجوجل (عربي)', t: 'textarea', w: true }, { k: 'seo_desc_en', l: 'Site description for Google (English)', t: 'textarea', w: true }, { k: 'og_image', l: 'رابط صورة المشاركة (تظهر لما حد يبعت لينك المتجر)' }, { k: 'low_stock_threshold', l: 'حد تنبيه المخزون المنخفض', t: 'number' }];
    const FM = [{ k: 'pixel_enabled', l: 'تشغيل Meta Pixel (بعد موافقة العميل على الكوكيز فقط)', t: 'checkbox' }, { k: 'pixel_id', l: 'Pixel ID' }];
    const FA = [{ k: 'automation_enabled', l: 'مفتاح الأتمتة الرئيسي (يوقف كل الذكاء الاصطناعي لو أُغلق)', t: 'checkbox' }, { k: 'ai_agent_enabled', l: 'تشغيل مساعد الإدارة الذكي', t: 'checkbox' }, { k: 'support_bot_enabled', l: 'تشغيل بوت خدمة العملاء', t: 'checkbox' }];
    view.innerHTML = `<div class="tt"><h1>إعدادات المتجر</h1></div><div class="pnl"><h3>بيانات المتجر</h3>${formHTML(FS, st)}<p><button class="btn" id="s1">حفظ</button></p></div><div class="pnl"><h3>Meta Pixel</h3>${formHTML(FM, me2)}<p class="mut">Conversions API وكتالوج المنتجات غير مفعّلين في هذه النسخة (راجع README).</p><p><button class="btn" id="s2">حفظ</button></p></div><div class="pnl"><h3>مفاتيح الأتمتة والذكاء الاصطناعي</h3>${formHTML(FA, { automation_enabled: true, ai_agent_enabled: true, support_bot_enabled: true, ...au })}<p><button class="btn" id="s3">حفظ</button></p></div>`;
    { const lb = document.createElement('div'); lb.className = 'pnl'; lb.innerHTML = `<h3>لوجو المتجر</h3><p class="mut">يظهر في الهيدر والأيقونة وصفحة الفاتورة. الحالي: ${st.logo ? 'لوجو مرفوع' : 'اللوجو الأصلي'}.</p><p><img id="lgp" src="${esc(st.logo || '../assets/logo.svg')}" style="height:80px;background:#fff;border:1px solid #ddd;border-radius:8px"></p><p><input type="file" id="lgf" accept="image/*"> <button class="btn sm o" id="lgr">رجوع للّوجو الأصلي</button></p>`; view.appendChild(lb);
      $('#lgf').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; const path = `logo-${Date.now()}-${f.name.replace(/[^a-z0-9._-]/gi, '_')}`; const r = await sb.storage.from('products').upload(path, f, { contentType: f.type }); if (r.error) return fail(r.error); const url = sb.storage.from('products').getPublicUrl(path).data.publicUrl; st.logo = url; await putSet('store', { ...st, ...readForm(FS, view), logo: url }); $('#lgp').src = url; };
      $('#lgr').onclick = async () => { delete st.logo; await putSet('store', { ...st, ...readForm(FS, view), logo: '' }); $('#lgp').src = '../assets/logo.svg'; }; }
    if (lvl('settings') === 'edit') {
      const tg = await getSet('private_telegram'); const box = document.createElement('div'); box.className = 'pnl';
      box.innerHTML = `<h3>إشعار تليجرام بالطلبات الجديدة</h3><p class="mut">1) افتح @BotFather في تليجرام وابعت /newbot واختار اسم، وانسخ التوكن اللي هيبعتهولك. 2) افتح البوت الجديد واضغط Start. 3) الصق التوكن هنا واضغط "ابحث عن محادثتي" ثم "رسالة تجربة" ثم حفظ. التوكن بيتخزن في قاعدة بياناتك أنت بس (للمالك والمدير فقط).</p><label class="ck" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="tge" ${tg.enabled ? 'checked' : ''}> تشغيل الإشعار</label><label style="display:block;margin:10px 0">توكن البوت<input style="display:block;width:100%;margin-top:4px" id="tgt" type="password" autocomplete="off" value="${esc(tg.token || '')}" placeholder="123456:ABC..."></label><label style="display:block;margin:10px 0">Chat ID<input style="display:block;width:100%;margin-top:4px" id="tgc" value="${esc(tg.chat_id || '')}" inputmode="numeric"></label><div class="toolbar"><button class="btn sm o" id="tgf">ابحث عن محادثتي</button><button class="btn sm o" id="tgx">رسالة تجربة</button><button class="btn sm" id="tgs">حفظ</button></div><div id="tgm" class="mut"></div>`;
      view.appendChild(box); const say = (t, e) => { $('#tgm').innerHTML = `<div class="msg ${e ? 'err' : ''}">${esc(t)}</div>`; };
      const api = async (m, body) => { const t = $('#tgt').value.trim(); if (!t) { say('الصق التوكن الأول', true); return null; } try { const r = await fetch(`https://api.telegram.org/bot${t}/${m}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }); const j = await r.json(); if (!j.ok) { say('تليجرام رفض: ' + (j.description || ''), true); return null; } return j.result; } catch (e) { say('تعذر الاتصال بتليجرام', true); return null; } };
      $('#tgf').onclick = async () => { const r = await api('getUpdates'); if (!r) return; const m = r.map((u) => (u.message || u.channel_post || {}).chat).filter(Boolean).pop(); if (!m) return say('مفيش رسائل. افتح البوت في تليجرام واضغط Start وابعت أي كلمة، وبعدين جرب تاني.', true); $('#tgc').value = m.id; say('تم العثور على المحادثة: ' + (m.first_name || m.title || m.id)); };
      $('#tgx').onclick = async () => { const c = $('#tgc').value.trim(); if (!c) return say('ابحث عن المحادثة الأول', true); const r = await api('sendMessage', { chat_id: c, text: '✅ TOP ZERO: الإشعارات شغالة. هتوصلك هنا رسالة عند كل طلب جديد.' }); if (r) say('اتبعتت رسالة تجربة، شوف تليجرام'); };
      $('#tgs').onclick = () => putSet('private_telegram', { enabled: $('#tge').checked, token: $('#tgt').value.trim(), chat_id: $('#tgc').value.trim() });
    }
    $('#s1').onclick = () => putSet('store', { ...st, ...readForm(FS, view) }); $('#s2').onclick = () => putSet('meta', { ...me2, ...readForm(FM, view) }); $('#s3').onclick = () => putSet('automation', { ...au, ...readForm(FA, view) });
  };
  V.homepage = async (view) => {
    const h = await getSet('home'); h.hero = h.hero || {}; h.sections = h.sections || [];
    const NM = { categories: 'التصنيفات', new: 'أحدث المنتجات', best: 'الأكثر مبيعاً', featured: 'المميزة', sale: 'العروض والخصومات', about: 'تعريف بالبراند', social: 'التواصل الاجتماعي' };
    const FH = [{ k: 'title_ar', l: 'العنوان (عربي)' }, { k: 'title_en', l: 'العنوان (English)' }, { k: 'sub_ar', l: 'النص الفرعي (عربي)' }, { k: 'sub_en', l: 'النص الفرعي (English)' }, { k: 'btn_ar', l: 'نص الزر (عربي)' }, { k: 'btn_en', l: 'نص الزر (English)' }, { k: 'link', l: 'رابط الزر' }, { k: 'image', l: 'رابط صورة الهيرو' }];
    const FT = [{ k: 'about_ar', l: 'نص التعريف (عربي)', t: 'textarea' }, { k: 'about_en', l: 'نص التعريف (English)', t: 'textarea' }];
    const draw = () => { view.innerHTML = `<div class="tt"><h1>محتوى الصفحة الرئيسية</h1></div><div class="pnl"><h3>الهيرو (الحملة الرئيسية)</h3>${formHTML(FH, h.hero)}<p>رفع صورة: <input type="file" id="hi" accept="image/*"></p></div><div class="pnl"><h3>ترتيب الأقسام وإظهارها</h3>${h.sections.map((s, i) => `<div class="toolbar"><label class="ck"><input type="checkbox" data-on="${i}" ${s.on ? 'checked' : ''}> ${NM[s.id] || s.id}</label><button class="btn sm o" data-u="${i}">↑</button><button class="btn sm o" data-d="${i}">↓</button></div>`).join('')}</div><div class="pnl">${formHTML(FT, h)}</div><p><button class="btn" id="sv">حفظ</button></p>`;
      $$('[data-u]').forEach((b) => (b.onclick = () => { const i = +b.dataset.u; if (i) { sync(); [h.sections[i - 1], h.sections[i]] = [h.sections[i], h.sections[i - 1]]; draw(); } })); $$('[data-d]').forEach((b) => (b.onclick = () => { const i = +b.dataset.d; if (i < h.sections.length - 1) { sync(); [h.sections[i + 1], h.sections[i]] = [h.sections[i], h.sections[i + 1]]; draw(); } }));
      $('#hi').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; const path = `home-${Date.now()}-${f.name.replace(/[^a-z0-9._-]/gi, '_')}`; const r = await sb.storage.from('products').upload(path, await shrink(f), { contentType: 'image/jpeg' }); if (r.error) return fail(r.error); sync(); h.hero.image = sb.storage.from('products').getPublicUrl(path).data.publicUrl; draw(); };
      $('#sv').onclick = async () => { sync(); await putSet('home', h); }; };
    const sync = () => { Object.assign(h.hero, readForm(FH, view)); Object.assign(h, readForm(FT, view)); $$('[data-on]').forEach((c) => (h.sections[+c.dataset.on].on = c.checked)); };
    draw();
  };


  const PG_DEF = {"about":{"ar":["من نحن","TOP ZERO براند ملابس مصري متخصص في الستريت وير. شعارنا \"من أجل راحتك\": قطع مريحة بتصميم عصري.","بنبيع في مصر حالياً، وبنخطط للتوسع في اكسسوارات وشحن دولي لاحقاً."],"en":["About us","TOP ZERO is an Egyptian streetwear brand. Our motto is \"For Your Comfort\": comfortable pieces with a modern design.","We sell in Egypt today and plan to expand into accessories and international shipping later."]},"privacy":{"ar":["سياسة الخصوصية","بنجمع البيانات اللازمة لتنفيذ طلبك فقط: الاسم، رقم الموبايل، العنوان، وتفاصيل الطلب. بنحفظها في قاعدة بيانات آمنة ولا نبيعها لأي طرف.","ملفات تعريف الارتباط الاختيارية (قياس الإعلانات وإحصاءات الزيارات) لا تعمل إلا بعد موافقتك، وتقدر ترفضها من نافذة الموافقة.","تقدر تطلب تعديل أو حذف بياناتك بالتواصل معنا على البريد أو واتساب."],"en":["Privacy Policy","We collect only what is needed to fulfil your order: name, phone number, address and order details. Data is stored in a secured database and is never sold.","Optional cookies (ad measurement and visit statistics) run only after you consent, and you can reject them in the consent banner.","You can ask us to correct or delete your data by contacting us by email or WhatsApp."]},"terms":{"ar":["الشروط والأحكام","بإتمام الطلب أنت بتوافق على الشروط دي. الأسعار بالجنيه المصري والدفع عند الاستلام.","ممكن نتواصل معاك لتأكيد الطلب قبل الشحن، ومن حقنا إلغاء أي طلب تعذر تأكيده أو تعذر توفره.","طلبات الاسترجاع والتبديل بتتم عن طريق خدمة العملاء."],"en":["Terms & Conditions","By placing an order you accept these terms. Prices are in Egyptian pounds and payment is cash on delivery.","We may contact you to confirm the order before shipping, and may cancel an order that cannot be confirmed or fulfilled.","Returns and exchanges are handled through customer service."]},"shipping":{"ar":["سياسة الشحن","بنشحن داخل مصر. تكلفة الشحن بتختلف حسب المحافظة وبتظهر لك بوضوح في صفحة إتمام الطلب قبل التأكيد.","تكلفة الشحن وقت الطلب هي اللي بتتسجل في طلبك ولا تتغير بعدها.","الدفع عند الاستلام."],"en":["Shipping Policy","We ship within Egypt. The shipping cost depends on the governorate and is shown clearly at checkout before you confirm.","The shipping cost at the time of the order is the one saved in your order and does not change afterwards.","Payment is cash on delivery."]},"faq":{"ar":["الأسئلة الشائعة","ازاي أطلب؟|اختار المنتج واللون والمقاس، أضفه للسلة، وكمل بياناتك في صفحة إتمام الطلب.","طرق الدفع؟|الدفع عند الاستلام.","ازاي أتابع طلبي؟|من صفحة \"تتبع طلب\" بإدخال رقم الطلب ورقم الموبايل، أو من حسابك.","ازاي أرجع منتج؟|تواصل مع خدمة العملاء على واتساب أو انستجرام أو فيسبوك."],"en":["FAQ","How do I order?|Pick a product, colour and size, add to cart, then fill in your details at checkout.","Payment methods?|Cash on delivery.","How do I track my order?|Use the \"Track an order\" page with your order number and phone, or your account.","How do I return an item?|Contact customer service on WhatsApp, Instagram or Facebook."]}};
  const PG_NM = { about: 'من نحن', privacy: 'سياسة الخصوصية', terms: 'الشروط والأحكام', shipping: 'سياسة الشحن', faq: 'الأسئلة الشائعة' };
  V.pages = async (view) => {
    const ps = await getSet('pages');
    const body = (k, l) => { const o = ps[k] || {}; return o['body_' + l] !== undefined && String(o['body_' + l]).trim() ? o['body_' + l] : PG_DEF[k][l].slice(1).join('\n'); };
    const ttl = (k, l) => ((ps[k] || {})['title_' + l]) || PG_DEF[k][l][0];
    view.innerHTML = `<div class="tt"><h1>الصفحات والسياسات</h1></div><div class="pnl"><p class="mut">كل صفحة بالعربي والإنجليزي. كل سطر = فقرة. في الأسئلة الشائعة اكتب السؤال والإجابة في سطر واحد بينهم علامة | . لو مسحت النص كله بترجع الصفحة للنص الافتراضي.</p></div>` + Object.keys(PG_NM).map((k) => `<div class="pnl"><h3>${PG_NM[k]}</h3><div class="toolbar"><label style="flex:1">العنوان (عربي)<input data-pt="${k}|ar" value="${esc(ttl(k, 'ar'))}"></label><label style="flex:1">Title (English)<input data-pt="${k}|en" value="${esc(ttl(k, 'en'))}"></label></div><label>النص (عربي)<textarea rows="7" data-pb="${k}|ar">${esc(body(k, 'ar'))}</textarea></label><label>Text (English)<textarea rows="7" data-pb="${k}|en" dir="ltr">${esc(body(k, 'en'))}</textarea></label></div>`).join('') + '<p><button class="btn" id="sv">حفظ كل الصفحات</button></p>';
    $('#sv').onclick = () => { const out = {}; Object.keys(PG_NM).forEach((k) => { out[k] = {}; ['ar', 'en'].forEach((l) => { out[k]['title_' + l] = $(`[data-pt="${k}|${l}"]`).value.trim(); const b = $(`[data-pb="${k}|${l}"]`).value.trim(); out[k]['body_' + l] = b === PG_DEF[k][l].slice(1).join('\n') ? '' : b; }); }); putSet('pages', out); };
  };


  const TX_DEF = {"ar":{"home":"الرئيسية","shop":"المتجر","about":"من نحن","contact":"تواصل معنا","faq":"الأسئلة الشائعة","privacy":"سياسة الخصوصية","terms":"الشروط والأحكام","shipping":"سياسة الشحن","search":"ابحث عن منتج","account":"حسابي","wishlist":"المفضلة","cart":"السلة","all":"كل المنتجات","sort":"ترتيب","newest":"الأحدث","priceAsc":"السعر: الأقل","priceDesc":"السعر: الأعلى","best":"الأكثر مبيعاً","cats":"التصنيفات","latest":"أحدث المنتجات","bestSellers":"الأكثر مبيعاً","featured":"منتجات مميزة","offers":"العروض والخصومات","viewAll":"عرض الكل","addCart":"أضف للسلة","buyNow":"اشتري الآن","color":"اللون","size":"المقاس","qty":"الكمية","inStock":"متوفر","outStock":"نفد المخزون","onlyLeft":"متبقي {n} فقط","pickOpts":"اختار اللون والمقاس","added":"تمت الإضافة للسلة","empty":"السلة فاضية","subtotal":"إجمالي المنتجات","discount":"الخصم","shippingFee":"الشحن","total":"الإجمالي","coupon":"كود الخصم","apply":"تطبيق","checkout":"إتمام الطلب","name":"الاسم","phone":"رقم الموبايل","phone2":"رقم موبايل تاني (اختياري)","gov":"المحافظة","city":"المدينة / المنطقة","address":"العنوان بالتفصيل","notes":"ملاحظات للتوصيل (اختياري)","payment":"طريقة الدفع","cod":"الدفع عند الاستلام","placeOrder":"تأكيد الطلب","orderDone":"تم استلام طلبك بنجاح","orderNo":"رقم الطلب","willContact":"هنتواصل معاك لتأكيد الطلب.","related":"منتجات مشابهة","reviews":"التقييمات","noReviews":"لا توجد تقييمات بعد","writeReview":"اكتب تقييمك","reviewNote":"التقييم يظهر بعد موافقة الإدارة","send":"إرسال","login":"تسجيل الدخول","signup":"إنشاء حساب","logout":"خروج","email":"البريد الإلكتروني","password":"كلمة المرور","myOrders":"طلباتي","addresses":"عناويني","profile":"بياناتي","save":"حفظ","delete":"حذف","status_pending":"في انتظار التأكيد","status_confirmed":"تم التأكيد","status_processing":"قيد التجهيز","status_shipped":"تم الشحن","status_delivered":"تم التسليم","status_cancelled":"ملغي","status_returned":"مرتجع","track":"تتبع طلب","trackHint":"ادخل رقم الطلب ورقم الموبايل","notFound":"مفيش طلب بالبيانات دي","demo":"وضع تجريبي: المتجر مش متوصل بقاعدة البيانات لسه (راجع SETUP.md). البيانات المعروضة أمثلة فقط.","needLogin":"سجل دخول الأول","noProducts":"مفيش منتجات","cookieTxt":"بنستخدم ملفات تعريف الارتباط لتحسين التجربة وقياس الإعلانات. تقدر ترفض الاختياري.","accept":"موافق","reject":"رفض الاختياري","followUs":"تابعنا","chatTitle":"مساعد TOP ZERO","chatHi":"أهلاً! اسألني عن المنتجات أو الطلبات.","chatPh":"اكتب رسالتك...","chatOff":"الشات مش متاح قبل ربط المتجر بقاعدة البيانات.","rights":"جميع الحقوق محفوظة","loading":"جاري التحميل...","err":"حصل خطأ، حاول تاني","soon":"قريباً","addFav":"أضف للمفضلة","cur":"ج.م","pcs":"قطعة","free":"مجاني","shipUnavail":"الشحن لهذه المحافظة غير متاح حالياً","fromPrice":"يبدأ من","share":"مشاركة","msgSent":"تم الإرسال","ordersEmpty":"مفيش طلبات لسه","fav_empty":"المفضلة فاضية","features":"المميزات","choose":"اختار","cities":"المدينة","tapTrack":"تتبع","contactNote":"طلبات الاسترجاع والاستفسارات بتتم من خلال خدمة العملاء على واتساب أو السوشيال ميديا.","invTitle":"فاتورة","invNum":"فاتورة رقم","invDate":"التاريخ","invCustomer":"العميل","invAddress":"العنوان","invItem":"الصنف","invQty":"الكمية","invPrice":"السعر","invTotal":"الإجمالي","invProducts":"المنتجات","invDiscount":"الخصم","invShipping":"الشحن","invPayment":"الدفع","invCod":"عند الاستلام","invThanks":"شكراً لتسوقك من TOP ZERO","invNotePh":"ملاحظة (اضغط تعديل ثم اكتب هنا)","invPrint":"طباعة","invStamp":"ختم","invStampOff":"شيل الختم","invEdit":"تعديل","invDone":"تم","invEditHint":"عدّل أي خانة (السعر، الكمية، الخصم، الشحن، الاسم، ملاحظة) والإجمالي بيتحسب لوحده. التعديل للطباعة فقط ولا يغيّر الطلب."},"en":{"home":"Home","shop":"Shop","about":"About","contact":"Contact","faq":"FAQ","privacy":"Privacy Policy","terms":"Terms & Conditions","shipping":"Shipping Policy","search":"Search products","account":"Account","wishlist":"Wishlist","cart":"Cart","all":"All products","sort":"Sort","newest":"Newest","priceAsc":"Price: low to high","priceDesc":"Price: high to low","best":"Best sellers","cats":"Categories","latest":"New arrivals","bestSellers":"Best sellers","featured":"Featured","offers":"Offers & deals","viewAll":"View all","addCart":"Add to cart","buyNow":"Buy now","color":"Color","size":"Size","qty":"Quantity","inStock":"In stock","outStock":"Out of stock","onlyLeft":"Only {n} left","pickOpts":"Choose color and size","added":"Added to cart","empty":"Your cart is empty","subtotal":"Subtotal","discount":"Discount","shippingFee":"Shipping","total":"Total","coupon":"Coupon code","apply":"Apply","checkout":"Checkout","name":"Full name","phone":"Mobile number","phone2":"Second mobile number (optional)","gov":"Governorate","city":"City / area","address":"Detailed address","notes":"Delivery notes (optional)","payment":"Payment method","cod":"Cash on delivery","placeOrder":"Place order","orderDone":"Your order was received","orderNo":"Order number","willContact":"We will contact you to confirm your order.","related":"You may also like","reviews":"Reviews","noReviews":"No reviews yet","writeReview":"Write a review","reviewNote":"Reviews appear after admin approval","send":"Send","login":"Log in","signup":"Sign up","logout":"Log out","email":"Email","password":"Password","myOrders":"My orders","addresses":"My addresses","profile":"Profile","save":"Save","delete":"Delete","status_pending":"Pending","status_confirmed":"Confirmed","status_processing":"Processing","status_shipped":"Shipped","status_delivered":"Delivered","status_cancelled":"Cancelled","status_returned":"Returned","track":"Track an order","trackHint":"Enter order number and mobile","notFound":"No order matches these details","demo":"Demo mode: the store is not connected to a database yet (see SETUP.md). Data shown is sample only.","needLogin":"Please log in first","noProducts":"No products","cookieTxt":"We use cookies to improve your experience and measure ads. You can reject the optional ones.","accept":"Accept","reject":"Reject optional","followUs":"Follow us","chatTitle":"TOP ZERO assistant","chatHi":"Hi! Ask me about products or orders.","chatPh":"Type your message...","chatOff":"Chat is unavailable until the store is connected to its database.","rights":"All rights reserved","loading":"Loading...","err":"Something went wrong, try again","soon":"Soon","addFav":"Add to wishlist","cur":"EGP","pcs":"pcs","free":"Free","shipUnavail":"Shipping to this governorate is not available right now","fromPrice":"From","share":"Share","msgSent":"Sent","ordersEmpty":"No orders yet","fav_empty":"Wishlist is empty","features":"Features","choose":"Choose","cities":"City","tapTrack":"Track","contactNote":"Returns and enquiries are handled through customer service on WhatsApp or social media.","invTitle":"Invoice","invNum":"Invoice no.","invDate":"Date","invCustomer":"Customer","invAddress":"Address","invItem":"Item","invQty":"Qty","invPrice":"Price","invTotal":"Total","invProducts":"Products","invDiscount":"Discount","invShipping":"Shipping","invPayment":"Payment","invCod":"Cash on delivery","invThanks":"Thank you for shopping at TOP ZERO","invNotePh":"Note (press edit then type here)","invPrint":"Print","invStamp":"Stamp","invStampOff":"Remove stamp","invEdit":"Edit","invDone":"Done","invEditHint":"Edit any field (price, qty, discount, shipping, name, note) and the total is recalculated. Editing is for printing only and does not change the order."}};
  V.texts = async (view) => {
    const cur = await getSet('texts'); const keys = Object.keys(TX_DEF.ar);
    const row = (k) => { const c = cur[k] || {}; return `<tr data-k="${k}"><td><small class="mut">${esc(k)}</small></td><td><input data-l="ar" value="${esc(c.ar !== undefined && c.ar !== '' ? c.ar : TX_DEF.ar[k])}" style="width:100%"></td><td><input dir="ltr" data-l="en" value="${esc(c.en !== undefined && c.en !== '' ? c.en : (TX_DEF.en[k] || ''))}" style="width:100%"></td></tr>`; };
    view.innerHTML = '<div class="tt"><h1>نصوص الموقع</h1></div><div class="pnl"><p class="mut">كل كلمة بتظهر للعميل في القوائم والأزرار وأسفل الموقع والرسائل. عدّل بالعربي والإنجليزي واضغط حفظ. لو رجّعت النص زي ما هو بيرجع للافتراضي. اسم الميزة/المفتاح على اليمين للمرجع فقط. توقيع المصمم ثابت ومش هنا.</p><input id="txq" placeholder="ابحث..." style="width:100%;margin:8px 0"></div><div class="pnl" style="overflow:auto"><table class="tbl"><tr><th>المفتاح</th><th>عربي</th><th>English</th></tr>' + keys.map(row).join('') + '</table></div><p><button class="btn" id="sv">حفظ النصوص</button></p>';
    $('#txq').oninput = (e) => { const q = e.target.value.trim().toLowerCase(); $('tr[data-k]').forEach((r) => { r.style.display = !q || r.textContent.toLowerCase().includes(q) || [...r.querySelectorAll('input')].some((i) => i.value.toLowerCase().includes(q)) ? '' : 'none'; }); };
    $('#sv').onclick = () => { const out = {}; keys.forEach((k) => { const r = $(`tr[data-k="${k}"]`), ar = $('[data-l=ar]', r).value.trim(), en = $('[data-l=en]', r).value.trim(), o = {}; if (ar && ar !== TX_DEF.ar[k]) o.ar = ar; if (en && en !== (TX_DEF.en[k] || '')) o.en = en; if (o.ar || o.en) out[k] = o; }); putSet('texts', out); };
  };

  /* ---------- APPEARANCE: colors + font ---------- */
  const FONTS = ['Cairo', 'Tajawal', 'Almarai', 'IBM Plex Sans Arabic', 'Noto Kufi Arabic'];
  const TH_DEF = { accent: '#b8f43c', accent2: '#9ad81f', dark: '#0b0b0b', bg: '#ffffff', red: '#e11d2e', font: 'Cairo' };
  V.look = async (view) => {
    const th = Object.assign({}, TH_DEF, await getSet('theme'));
    const row = (k, l, h) => `<div style="margin:10px 0"><label>${esc(l)}</label><div style="display:flex;gap:8px;align-items:center;margin-top:4px"><input type="color" data-c="${k}" value="${esc(th[k] || '#000000')}" style="width:56px;height:40px;padding:2px;border:1px solid #ddd;border-radius:8px"><input data-x="${k}" value="${esc(th[k] || '')}" dir="ltr" style="flex:1"><span data-sv="${k}" style="width:40px;height:40px;border-radius:8px;border:1px solid #ddd;background:${esc(th[k] || '#fff')}"></span></div><small class="mut">${esc(h || '')}</small></div>`;
    view.innerHTML = `<div class="tt"><h1>المظهر والألوان</h1></div><div class="pnl"><p class="mut">الألوان والخط بتتطبق على كل صفحات المتجر. تقدر ترجع لأي وقت للتصميم الأصلي بزرار "رجوع للأصلي".</p>${row('accent', 'اللون المميز (الأخضر الليموني)', 'بيظهر في الأزرار والشريط العلوي والعناوين')}${row('accent2', 'اللون المميز الغامق', 'لما العميل يقف بالماوس على الزرار')}${row('dark', 'اللون الغامق', 'النصوص والعناصر الداكنة والهيدر')}${row('bg', 'لون الخلفية', 'خلفية كل الصفحات والنصوص الغامقة')}${row('red', 'لون التنبيه والخصم', 'الشارات الحمراء وأزرار الحذف والأخطاء')}<label>الخط<select id="thf">${FONTS.map((f) => `<option ${f === th.font ? 'selected' : ''}>${f}</option>`).join('')}</select></label><p class="mut">لو الخط مش متاح على جهاز العميل بيرجع لخط Cairo.</p></div><div class="pnl"><h3>معاينة</h3><div id="thpv" style="background:${esc(th.bg)};color:${esc(th.dark)};border:1px solid #ddd;border-radius:12px;padding:16px;font-family:'${esc(th.font)}',Cairo,sans-serif"><div style="background:${esc(th.dark)};color:${esc(th.bg)};padding:8px 12px;border-radius:8px;font-weight:700">TOP ZERO</div><h3 style="margin:12px 0 4px">من أجل راحتك</h3><p style="margin:0 0 12px">ستريت وير مصري بتصميم مريح</p><span style="background:${esc(th.accent)};color:${esc(th.dark)};padding:9px 16px;border-radius:8px;font-weight:700">تسوق الآن</span> <span style="border-bottom:4px solid ${esc(th.accent)};padding-bottom:2px">عنوان قسم</span></div></div><p><button class="btn" id="sv">حفظ المظهر</button> <button class="btn o" id="rs">رجوع للأصلي</button></p>`;
    const paint = () => { const p = $('#thpv', view); if (!p) return; p.style.background = th.bg; p.style.color = th.dark; p.style.fontFamily = `'${th.font}',Cairo,sans-serif`; const b = p.firstElementChild; if (b) { b.style.background = th.dark; b.style.color = th.bg; } const s = p.querySelector('span'); if (s) { s.style.background = th.accent; s.style.color = th.dark; } };
    const sync = (k, v) => { th[k] = v; const c = $('[data-c="' + k + '"]', view), x = $('[data-x="' + k + '"]', view), sw = $('[data-sv="' + k + '"]', view); if (c && /^#[0-9a-f]{6}$/i.test(v)) c.value = v; if (x && x.value !== v) x.value = v; if (sw) sw.style.background = v; paint(); };
    $$('[data-c]', view).forEach((c) => (c.oninput = () => sync(c.dataset.c, c.value)));
    $$('[data-x]', view).forEach((x) => (x.oninput = () => sync(x.dataset.x, x.value.trim())));
    $('#thf', view).onchange = (e) => { th.font = e.target.value; paint(); };
    $('#sv', view).onclick = () => putSet('theme', th);
    $('#rs', view).onclick = () => { putSet('theme', {}); V.look(view); };
  };

  /* ---------- LINKS: header menu + footer columns ---------- */
  const LK_DEF = {
    nav: [{ ar: 'الرئيسية', en: 'Home', url: 'index.html' }, { ar: 'المتجر', en: 'Shop', url: 'shop.html' }, { ar: 'من نحن', en: 'About', url: 'about.html' }, { ar: 'تواصل معنا', en: 'Contact', url: 'contact.html' }, { ar: 'تتبع طلب', en: 'Track', url: 'track.html' }],
    cols: [
      { ar: 'المتجر', en: 'Shop', items: [{ ar: 'كل المنتجات', en: 'All products', url: 'shop.html' }, { ar: 'تتبع طلب', en: 'Track', url: 'track.html' }, { ar: 'حسابي', en: 'Account', url: 'account.html' }] },
      { ar: 'من نحن', en: 'About', items: [{ ar: 'من نحن', en: 'About', url: 'about.html' }, { ar: 'سياسة الشحن', en: 'Shipping', url: 'shipping.html' }, { ar: 'الأسئلة الشائعة', en: 'FAQ', url: 'faq.html' }, { ar: 'سياسة الخصوصية', en: 'Privacy', url: 'privacy.html' }, { ar: 'الشروط والأحكام', en: 'Terms', url: 'terms.html' }, { ar: 'تواصل معنا', en: 'Contact', url: 'contact.html' }] }
    ]
  };
  V.links = async (view) => {
    const cur = await getSet('links');
    const nav = Array.isArray(cur.nav) && cur.nav.length ? cur.nav.map((x) => Object.assign({}, x)) : LK_DEF.nav.map((x) => Object.assign({}, x));
    const cols = Array.isArray(cur.cols) && cur.cols.length ? cur.cols.map((c) => Object.assign({}, c, { items: (c.items || []).map((x) => Object.assign({}, x)) })) : LK_DEF.cols.map((c) => Object.assign({}, c, { items: c.items.map((x) => Object.assign({}, x)) }));
    const rowN = (x, i) => `<div class="toolbar" data-navrow="${i}" style="gap:6px"><input data-n="ar" value="${esc(x.ar || '')}" placeholder="عربي" style="flex:1"><input data-n="en" dir="ltr" value="${esc(x.en || '')}" placeholder="English" style="flex:1"><input data-n="url" dir="ltr" value="${esc(x.url || '')}" placeholder="shop.html" style="flex:1"><button type="button" class="btn sm o" data-nup="${i}">↑</button><button type="button" class="btn sm o" data-ndn="${i}">↓</button><button type="button" class="btn sm o" data-nrm="${i}">✕</button></div>`;
    const rowI = (x, i) => `<div class="toolbar" data-it="${i}" style="gap:6px"><input data-i="ar" value="${esc(x.ar || '')}" placeholder="عربي" style="flex:1"><input data-i="en" dir="ltr" value="${esc(x.en || '')}" placeholder="English" style="flex:1"><input data-i="url" dir="ltr" value="${esc(x.url || '')}" placeholder="shop.html" style="flex:1"><button type="button" class="btn sm o" data-iup="${i}">↑</button><button type="button" class="btn sm o" data-idn="${i}">↓</button><button type="button" class="btn sm o" data-irm="${i}">✕</button></div>`;
    const read = () => {
      $$('[data-navrow]', view).forEach((r, i) => { nav[i] = { ar: $('[data-n="ar"]', r).value.trim(), en: $('[data-n="en"]', r).value.trim(), url: $('[data-n="url"]', r).value.trim() }; });
      $$('[data-col]', view).forEach((cb, ci) => { if (!cols[ci]) return; cols[ci].ar = $('[data-ct="ar"]', cb).value.trim(); cols[ci].en = $('[data-ct="en"]', cb).value.trim(); cols[ci].items = $$('[data-it]', cb).map((r) => ({ ar: $('[data-i="ar"]', r).value.trim(), en: $('[data-i="en"]', r).value.trim(), url: $('[data-i="url"]', r).value.trim() })); });
    };
    const draw = () => {
      view.innerHTML = `<div class="tt"><h1>روابط القوائم والفوتر</h1></div><div class="pnl"><h3>قائمة الهيدر (المنيو فوق)</h3><p class="mut">اكتب الرابط زي ما هو: index.html أو shop.html?cat=men، أو رابط كامل يبدأ بـ https:// . السطر الفاضي بيتشال وقت الحفظ.</p>${nav.map(rowN).join('')}<p><button type="button" class="btn sm o" id="an">+ إضافة رابط</button></p></div>` +
        cols.map((c, ci) => `<div class="pnl" data-col="${ci}"><h3>عمود فوتر ${ci + 1}</h3><div class="toolbar" style="gap:6px"><input data-ct="ar" value="${esc(c.ar || '')}" placeholder="عنوان العمود (عربي)" style="flex:1"><input data-ct="en" dir="ltr" value="${esc(c.en || '')}" placeholder="Column title (English)" style="flex:1"><button type="button" class="btn sm o" data-rc="${ci}">حذف العمود</button></div>${(c.items || []).map(rowI).join('')}<p><button type="button" class="btn sm o" data-ac="${ci}">+ إضافة رابط للعمود</button></p></div>`).join('') +
        `<p><button type="button" class="btn o" id="acol">+ عمود فوتر جديد</button></p><p><button class="btn" id="sv">حفظ الروابط</button> <button class="btn o" id="rs">رجوع للأصلي</button></p>`;
      $$('[data-nup]', view).forEach((b) => (b.onclick = () => { read(); const i = +b.dataset.nup; if (i) { const t = nav[i - 1]; nav[i - 1] = nav[i]; nav[i] = t; } draw(); }));
      $$('[data-ndn]', view).forEach((b) => (b.onclick = () => { read(); const i = +b.dataset.ndn; if (i < nav.length - 1) { const t = nav[i + 1]; nav[i + 1] = nav[i]; nav[i] = t; } draw(); }));
      $$('[data-nrm]', view).forEach((b) => (b.onclick = () => { read(); nav.splice(+b.dataset.nrm, 1); draw(); }));
      $$('[data-iup]', view).forEach((b) => (b.onclick = () => { read(); const ci = +b.closest('[data-col]').dataset.col, i = +b.dataset.iup, a = cols[ci].items; if (i) { const t = a[i - 1]; a[i - 1] = a[i]; a[i] = t; } draw(); }));
      $$('[data-idn]', view).forEach((b) => (b.onclick = () => { read(); const ci = +b.closest('[data-col]').dataset.col, i = +b.dataset.idn, a = cols[ci].items; if (i < a.length - 1) { const t = a[i + 1]; a[i + 1] = a[i]; a[i] = t; } draw(); }));
      $$('[data-irm]', view).forEach((b) => (b.onclick = () => { read(); const ci = +b.closest('[data-col]').dataset.col; cols[ci].items.splice(+b.dataset.irm, 1); draw(); }));
      $$('[data-ac]', view).forEach((b) => (b.onclick = () => { read(); const ci = +b.dataset.ac; cols[ci].items.push({ ar: '', en: '', url: '' }); draw(); }));
      $$('[data-rc]', view).forEach((b) => (b.onclick = () => { read(); if (cols.length < 2) return toast('لازم يفضل عمود واحد على الأقل', true); if (confirm('حذف العمود ده؟')) { cols.splice(+b.dataset.rc, 1); draw(); } }));
      $('#an', view).onclick = () => { read(); nav.push({ ar: '', en: '', url: '' }); draw(); };
      $('#acol', view).onclick = () => { read(); if (cols.length >= 3) return toast('٣ أعمدة كفاية', true); cols.push({ ar: '', en: '', items: [{ ar: '', en: '', url: '' }] }); draw(); };
      $('#sv', view).onclick = () => { read(); putSet('links', { nav: nav.filter((x) => x.url), cols: cols.map((c) => ({ ar: c.ar, en: c.en, items: (c.items || []).filter((x) => x.url) })) }); };
      $('#rs', view).onclick = () => { putSet('links', {}); V.links(view); };
    };
    draw();
  };

  /* ---------- AI INSTRUCTIONS ---------- */
  const AI_DEF = {
    support_prompt: "You are the customer support assistant of TOP ZERO, an Egyptian clothing brand (motto: For Your Comfort). Reply in the customer's language (Egyptian Arabic by default), short and friendly. Only state prices, stock, offers, shipping and order status that come from tool results; never invent them. Order status requires the order number AND phone from the customer. Payment is cash on delivery. Returns are handled by customer service: use request_human. If you cannot help or the customer asks for a person, ask for name and phone and call request_human.",
    support_off: 'استلمنا رسالتك وفريقنا هيرد عليك في أقرب وقت. ممكن كمان تتواصل معنا على واتساب.',
    admin_prompt: 'You are the TOP ZERO store admin assistant. Reply in Egyptian Arabic, short. Use the tools for every real data or action; never invent orders, stock or results. Report only what tool results say, and say clearly when a tool failed. Never claim success without an ok result.'
  };
  V.ai = async (view) => {
    const a = await getSet('ai');
    view.innerHTML = `<div class="tt"><h1>تعليمات الذكاء الاصطناعي</h1></div><div class="pnl"><h3>بوت خدمة العملاء (الشات في المتجر)</h3><p class="mut">دي التعليمات اللي البوت بيتبعها مع العملاء. سيبه فاضي بيرجع للنص الأصلي.</p><label>التعليمات<textarea rows="7" id="a1" dir="ltr">${esc(a.support_prompt || '')}</textarea></label><label>رسالة الرد لما البوت يكون مقفول<textarea rows="3" id="a2">${esc(a.support_off || '')}</textarea></label><details><summary class="mut">النص الأصلي</summary><p class="mut" dir="ltr">${esc(AI_DEF.support_prompt)}</p><p class="mut">${esc(AI_DEF.support_off)}</p></details></div><div class="pnl"><h3>مساعد الإدارة الذكي</h3><p class="mut">التعليمات اللي مساعد الأدمن بيشتغل بيها في تاب "مساعد الإدارة الذكي".</p><label>التعليمات<textarea rows="6" id="a3" dir="ltr">${esc(a.admin_prompt || '')}</textarea></label><details><summary class="mut">النص الأصلي</summary><p class="mut" dir="ltr">${esc(AI_DEF.admin_prompt)}</p></details></div><p><button class="btn" id="sv">حفظ التعليمات</button> <button class="btn o" id="rs">رجوع للنص الأصلي</button></p><div class="pnl"><div class="msg">الحفظ هنا بيخزّن النص في إعدادات متجرك. تفعيله على البوت نفسه بيتم مع نشر تحديث الوظايف.</div></div>`;
    $('#sv', view).onclick = () => putSet('ai', { support_prompt: $('#a1', view).value.trim(), support_off: $('#a2', view).value.trim(), admin_prompt: $('#a3', view).value.trim() });
    $('#rs', view).onclick = () => { putSet('ai', {}); V.ai(view); };
  };

  V.whatsapp = async (view) => {
    const w = await loadWA(); w.templates = w.templates || {};
    const logs = await sb.from('wa_log').select('*').order('at', { ascending: false }).limit(100);
    const sample = { customer_name: 'أحمد', order_no: 5100, total: 650 };
    view.innerHTML = `<div class="tt"><h1>إعدادات واتساب</h1></div><div class="pnl"><div class="msg">الوضع الحالي: <b>إرسال يدوي</b>. الزر في صفحة الطلب يفتح واتساب برسالة جاهزة وأنت تضغط إرسال. الإرسال التلقائي الكامل يحتاج WhatsApp Business API الرسمي (مدفوع حسب الرسائل) وغير مفعّل. راجع README.</div><label class="ck"><input type="checkbox" id="we" ${w.enabled ? 'checked' : ''}> تفعيل رسائل واتساب (مفتاح رئيسي)</label></div>${Object.entries(WEV).map(([k, l]) => { const t = w.templates[k] || { on: true, ar: '', en: '' }; return `<div class="pnl"><label class="ck"><input type="checkbox" data-on="${k}" ${t.on ? 'checked' : ''}> <b>${l}</b></label><label>النص (عربي) - المتغيرات: {name} {order_no} {total} {items} {gov} {address}<textarea data-t="${k}">${esc(t.ar)}</textarea></label><label>English<textarea data-te="${k}">${esc(t.en)}</textarea></label><p class="mut">معاينة: ${esc(waText(t, sample))}</p></div>`; }).join('')}<p><button class="btn" id="sv">حفظ</button></p><div class="pnl"><h3>سجل الإرسال</h3>${tbl(['الوقت', 'الهاتف', 'الحدث', 'الوضع', 'الحالة'], (logs.data || []).map((x) => [dt(x.at), x.phone, WEV[x.event] || x.event, x.mode === 'manual' ? 'يدوي' : 'API', x.status === 'opened' ? 'تم فتح واتساب' : x.status]))}</div>`;
    $('#sv').onclick = () => { const t = {}; Object.keys(WEV).forEach((k) => (t[k] = { on: $(`[data-on="${k}"]`).checked, ar: $(`[data-t="${k}"]`).value, en: $(`[data-te="${k}"]`).value })); putSet('whatsapp', { ...w, enabled: $('#we').checked, mode: 'manual', templates: t }); };
  };

  /* ---------- CHATS (live view, silent take over) ---------- */
  let chan = null;
  V.chats = async (view) => {
    const [ss, sr] = await Promise.all([sb.from('chat_sessions').select('*').order('last_message_at', { ascending: false }).limit(100), sb.from('support_requests').select('*').order('created_at', { ascending: false }).limit(50)]); if (ss.error) return fail(ss.error);
    view.innerHTML = `<div class="tt"><h1>خدمة العملاء والمحادثات</h1></div><div class="cb"><div class="l" id="cl"></div><div class="r"><div class="b" id="cm"><p class="mut c">اختار محادثة</p></div><div class="bar2" id="cbar"></div></div></div><div class="pnl mt"><h3>طلبات التواصل مع موظف</h3>${tbl(['الوقت', 'الاسم', 'الهاتف', 'ملاحظة', 'الحالة'], (sr.data || []).map((x) => [dt(x.created_at), x.name, x.phone, x.note, x.status]))}</div>`;
    let cur = null; const list = ss.data;
    const drawL = () => { $('#cl').innerHTML = list.map((s) => `<div data-s="${s.id}" class="${cur === s.id ? 'on' : ''}">${esc(s.customer_label || 'زائر ' + s.id.slice(0, 4))} ${s.taken_over_by ? '<span class="pill">مستلمة</span>' : ''}<br><small class="mut">${dt(s.last_message_at)}</small></div>`).join('') || '<p class="mut c">لا توجد محادثات</p>'; $$('[data-s]').forEach((d) => (d.onclick = () => openS(d.dataset.s))); };
    async function openS(id) { cur = id; drawL(); const s = list.find((x) => x.id === id); const m = await sb.from('chat_messages').select('*').eq('session_id', id).order('id'); const L = { customer: 'العميل', ai: 'AI', admin: 'موظف' };
      $('#cm').innerHTML = (m.data || []).map((x) => `<div class="m ${x.role}"><small>${L[x.role]}</small><br>${esc(x.content)}</div>`).join(''); $('#cm').scrollTop = 1e6;
      const mine = s.taken_over_by === me.id;
      $('#cbar').innerHTML = s.taken_over_by ? `<input id="rt" placeholder="${mine ? 'اكتب ردك (العميل مش هيعرف إنه موظف بدل الـ AI)' : 'المحادثة مستلمة من موظف آخر'}" ${mine ? '' : 'disabled'}><button class="btn sm" id="rs" ${mine ? '' : 'disabled'}>رد</button><button class="btn sm o" id="rl">إعادة للـ AI</button>` : '<button class="btn sm" id="tk">استلام المحادثة (إيقاف رد الـ AI)</button>';
      if (s.taken_over_by) { $('#rl').onclick = async () => { await sb.from('chat_sessions').update({ taken_over_by: null, taken_over_at: null }).eq('id', id); s.taken_over_by = null; openS(id); }; if (mine) { const send = async () => { const v = $('#rt').value.trim(); if (!v) return; $('#rt').value = ''; const r = await sb.from('chat_messages').insert({ session_id: id, role: 'admin', content: v }); if (r.error) return fail(r.error); await sb.from('chat_sessions').update({ last_message_at: new Date().toISOString() }).eq('id', id); openS(id); }; $('#rs').onclick = send; $('#rt').onkeydown = (e) => e.key === 'Enter' && send(); } }
      else $('#tk').onclick = async () => { const r = await sb.from('chat_sessions').update({ taken_over_by: me.id, taken_over_at: new Date().toISOString() }).eq('id', id); if (r.error) return fail(r.error); s.taken_over_by = me.id; openS(id); };
    }
    drawL();
    if (chan) sb.removeChannel(chan);
    chan = sb.channel('chat-live').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, (p) => { const s = list.find((x) => x.id === p.new.session_id); if (s) s.last_message_at = p.new.created_at; if (p.new.session_id === cur) openS(cur); else drawL(); if (!s) V.chats(view); }).subscribe();
  };

  /* ---------- AI ADMIN ASSISTANT ---------- */
  V.assistant = async (view) => {
    const hist = []; let local = false;
    view.innerHTML = `<div class="tt"><h1>مساعد الإدارة الذكي</h1></div><div class="pnl"><p class="mut">اطلب منه إجراءات حقيقية: "اعرض الطلبات الجديدة"، "المخزون المنخفض"، "إحصائيات المبيعات"، "اعمل كوبون ..."، "اخف المنتج ...". أي تغيير في البيانات بيطلب تأكيدك قبل التنفيذ. كل إجراء يتسجل في سجل العمليات.</p><div class="cb" style="grid-template-columns:1fr;height:60vh"><div class="r"><div class="b" id="ab"></div><form class="bar2" id="af"><input id="ai" placeholder="اكتب طلبك..." autocomplete="off"><button class="btn sm">إرسال</button></form></div></div></div>`;
    const say = (c, t, extra) => { const d = document.createElement('div'); d.className = 'm ' + c; d.textContent = t; if (extra) d.appendChild(extra); $('#ab').appendChild(d); $('#ab').scrollTop = 1e6; return d; };
    say('bot', 'أهلاً! أنا مساعد الإدارة. اطلب مني أي إجراء من اللي فوق.');
    const confirmBox = (pa) => { const w = document.createElement('div'); w.innerHTML = `<p><b>تأكيد مطلوب:</b> ${esc(pa.summary)}</p>`; const y = document.createElement('button'); y.className = 'btn sm'; y.textContent = 'تأكيد'; const n = document.createElement('button'); n.className = 'btn sm o'; n.textContent = 'إلغاء'; w.append(y, ' ', n); y.onclick = async () => { w.remove(); const r = await callAI({ confirm: pa }); show(r); }; n.onclick = () => { w.remove(); say('bot', 'تم الإلغاء.'); }; return w; };
    const show = (r) => { if (!r) return; if (r.error) return say('bot', 'خطأ: ' + r.error); (r.actions || []).forEach((a) => say('bot', (a.ok ? '✓ ' : '✗ ') + a.text)); if (r.reply) say('bot', r.reply, r.pending_action ? confirmBox(r.pending_action) : null); else if (r.pending_action) say('bot', 'محتاج تأكيدك.', confirmBox(r.pending_action)); };
    async function callAI(body) {
      const { data } = await sb.auth.getSession();
      try { const resp = await fetch(C.SUPABASE_URL + '/functions/v1/ai-agent', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify({ messages: hist, ...body }) });
        const j = await resp.json().catch(() => ({})); if (resp.status === 503 || resp.status === 404 || j.error === 'ai_not_configured') return { fallback: true, why: j.error }; if (!resp.ok) return { error: j.error || 'HTTP ' + resp.status }; return j; } catch (e) { return { fallback: true, why: 'unreachable' }; }
    }
    $('#af').onsubmit = async (e) => { e.preventDefault(); const v = $('#ai').value.trim(); if (!v) return; $('#ai').value = ''; say('me', v); hist.push({ role: 'user', text: v });
      const r = await callAI({}); if (r && r.fallback) { if (!local) { local = true; say('bot', r.why === 'automation_off' ? 'المساعد متوقف من إعدادات الأتمتة.' : 'مفتاح Gemini غير مضبوط (أو الدالة غير منشورة)، فبشتغل بالأوامر المحلية البسيطة فقط. شوف SETUP.md لتفعيل الذكاء الاصطناعي.'); } if (r.why === 'automation_off') return; return localCmd(v); }
      if (r && r.reply) hist.push({ role: 'model', text: r.reply }); show(r); };
    async function localCmd(v) {
      const t = v.toLowerCase();
      if (/طلبات.*جديد|new orders|pending/.test(t)) { const r = await sb.from('orders').select('order_no,customer_name,total,created_at').eq('status', 'pending').order('created_at', { ascending: false }).limit(15); return say('bot', (r.data || []).length ? r.data.map((o) => `#${o.order_no} ${o.customer_name} ${money(o.total)}`).join('\n') : 'لا توجد طلبات جديدة.'); }
      if (/مخزون|low stock|ناقص/.test(t)) { const s = await rpc('stats_summary', { p_days: 30 }); return say('bot', s && s.low_stock && s.low_stock.length ? s.low_stock.map((x) => `${x.name_ar} ${x.color}/${x.size}: ${x.available}`).join('\n') : 'لا يوجد مخزون منخفض.'); }
      if (/إحصائ|احصائ|stats|مبيعات/.test(t)) { const s = await rpc('stats_summary', { p_days: 30 }); return say('bot', s && s.sales !== undefined ? `مبيعات 30 يوم: ${money(s.sales)}\nالطلبات: ${s.orders}\nفي الانتظار: ${s.pending}\nالأكثر مبيعاً: ${s.top_products.map((x) => x.name + ' (' + x.qty + ')').join('، ') || '-'}` : 'غير متاح.'); }
      const h = t.match(/^(اخف|أخف|hide|اظهر|أظهر|show)\s+(.+)$/); if (h) { const hide = /اخف|أخف|hide/.test(h[1]); const r = await sb.from('products').select('id,name_ar,name_en').or(`name_ar.ilike.%${h[2].replace(/[%,()]/g, '')}%,name_en.ilike.%${h[2].replace(/[%,()]/g, '')}%`).limit(2); if (!r.data || r.data.length !== 1) return say('bot', r.data && r.data.length > 1 ? 'في أكتر من منتج بالاسم ده، حدد أكتر.' : 'ملقيتش المنتج.'); const u = await sb.from('products').update({ status: hide ? 'hidden' : 'active' }).eq('id', r.data[0].id); return say('bot', u.error ? 'فشل: ' + u.error.message : `${hide ? 'تم إخفاء' : 'تم إظهار'} ${r.data[0].name_ar} (متسجل في سجل العمليات).`); }
      say('bot', 'الأوامر المحلية المتاحة: "طلبات جديدة"، "مخزون منخفض"، "إحصائيات"، "اخف <اسم منتج>"، "اظهر <اسم منتج>". باقي الأوامر محتاجة تفعيل Gemini.');
    }
  };

  /* ---------- REPORTS ---------- */
  V.reports = async (view) => {
    view.innerHTML = `<div class="tt"><h1>التقارير</h1><select id="dy"><option value="7">7 أيام</option><option value="30" selected>30 يوم</option><option value="90">90 يوم</option></select></div><div id="rp"></div>`;
    const go = async () => { const s = await rpc('stats_summary', { p_days: +$('#dy').value }); if (!s || s === true) return; const mx = Math.max(1, ...s.daily.map((d) => +d.sales)); const f = s.funnel || {};
      $('#rp').innerHTML = `<div class="cards"><div class="cd"><small>المبيعات</small><b>${money(s.sales)}</b></div><div class="cd"><small>الطلبات</small><b>${s.orders}</b></div><div class="cd"><small>مشاهدات المنتجات</small><b>${f.ViewContent || 0}</b></div><div class="cd"><small>إضافة للسلة</small><b>${f.AddToCart || 0}</b></div><div class="cd"><small>الضغط على اشتري الآن</small><b>${f.BuyNowClick || 0}</b></div><div class="cd"><small>بدء إتمام الطلب</small><b>${f.InitiateCheckout || 0}</b></div><div class="cd"><small>طلبات مكتملة (Purchase)</small><b>${f.Purchase || 0}</b></div><div class="cd"><small>معدل التحويل</small><b>${f.ViewContent ? ((f.Purchase || 0) / f.ViewContent * 100).toFixed(1) + '%' : '-'}</b></div></div><p class="mut">أحداث الزيارات تُسجل فقط للزوار الذين وافقوا على الكوكيز.</p>
      <div class="pnl"><h3>المبيعات اليومية</h3><div class="bars">${s.daily.map((d) => `<div><span style="width:80px">${d.day}</span><i style="width:${(d.sales / mx) * 60}%"></i> ${money(d.sales)} (${d.orders})</div>`).join('') || '<p class="mut">لا بيانات</p>'}</div></div>
      <div class="pnl"><h3>الأكثر مشاهدة</h3>${tbl(['المنتج', 'المشاهدات'], s.top_viewed.map((x) => [x.name_ar, x.views]))}</div><div class="pnl"><h3>مصادر الطلبات (UTM)</h3>${tbl(['المصدر', 'الطلبات'], s.sources.map((x) => [x.src, x.orders]))}</div><div class="pnl"><h3>الأكثر مبيعاً</h3>${tbl(['المنتج', 'الكمية', 'الإيراد'], s.top_products.map((x) => [x.name, x.qty, money(x.revenue)]))}</div>`; };
    $('#dy').onchange = go; go();
  };

  /* ---------- USERS & PERMISSIONS ---------- */
  const SECS = [['orders', 'الطلبات'], ['products', 'المنتجات والتصنيفات والتقييمات'], ['stock', 'المخزون والمخازن'], ['customers', 'العملاء'], ['coupons', 'الكوبونات والعروض'], ['shipping', 'الشحن'], ['settings', 'إعدادات المتجر والصفحة الرئيسية وواتساب'], ['chat', 'المحادثات وخدمة العملاء (شات العملاء مع المساعد الذكي)'], ['visitors', 'الزوار والتتبع'], ['reports', 'الإحصائيات والتقارير'], ['audit', 'سجل العمليات'], ['orders_delete', 'حذف الطلبات نهائياً (اختر تعديل للسماح)']];
  const LV = { none: 'ممنوع', view: 'مشاهدة فقط', edit: 'مشاهدة وتعديل' };
  const allP = (v, audit) => Object.fromEntries(SECS.map(([k]) => [k, k === 'audit' ? audit : v]));
  const TPL = [
    ['cs', 'خدمة عملاء', { orders: 'view', customers: 'view', chat: 'edit' }],
    ['ord', 'مسؤول طلبات', { orders: 'edit', customers: 'view', shipping: 'view', chat: 'view' }],
    ['prod', 'مدير منتجات', { products: 'edit', stock: 'edit', coupons: 'view' }],
    ['inv', 'مسؤول مخزون', { stock: 'edit', products: 'view' }],
    ['mkt', 'تسويق', { coupons: 'edit', products: 'view', visitors: 'view', reports: 'view', settings: 'view' }],
    ['vw', 'مشاهدة فقط', allP('view', 'none')],
    ['all', 'كل الصلاحيات', allP('edit', 'edit')]
  ];
  const permSummary = (p) => { const e = SECS.filter(([k]) => (p || {})[k] === 'edit').map((x) => x[1].split(' ')[0]), v = SECS.filter(([k]) => (p || {})[k] === 'view').map((x) => x[1].split(' ')[0]); return `${e.length ? `<b>تعديل:</b> ${esc(e.join('، '))}<br>` : ''}${v.length ? `<b>مشاهدة:</b> ${esc(v.join('، '))}` : ''}` || '<span class="mut">بدون صلاحيات</span>'; };
  const permMatrix = (p) => `<div class="tplrow"><small class="mut">قوالب جاهزة (تقدر تعدل بعدها):</small> ${TPL.map(([k, n]) => `<button type="button" class="btn sm o" data-tpl="${k}">${esc(n)}</button>`).join(' ')}</div><div class="pm">${SECS.map(([k, n]) => `<div class="pr"><span>${esc(n)}</span><div class="seg" data-sec="${k}">${['none', 'view', 'edit'].map((l) => `<label><input type="radio" name="p_${k}" value="${l}" ${((p || {})[k] || 'none') === l ? 'checked' : ''}><i>${LV[l]}</i></label>`).join('')}</div></div>`).join('')}</div>`;
  const readMatrix = (el) => { const o = {}; SECS.forEach(([k]) => { const c = $(`input[name="p_${k}"]:checked`, el); if (c && c.value !== 'none') o[k] = c.value; }); return o; };
  const bindTpl = (el) => $$('[data-tpl]', el).forEach((b) => (b.onclick = () => { const t = TPL.find((x) => x[0] === b.dataset.tpl)[2]; SECS.forEach(([k]) => { const r = $(`input[name="p_${k}"][value="${t[k] || 'none'}"]`, el); if (r) r.checked = true; }); }));
  const adminFn = async (body) => { const { data: s } = await sb.auth.getSession(); try { const r = await fetch(C.SUPABASE_URL + '/functions/v1/admin-users', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + s.session.access_token }, body: JSON.stringify({ ...body, jwt: s.session.access_token }) }); const j = await r.json(); if (!r.ok || j.error) { fail({ message: j.error || 'error' }); return null; } return j; } catch (e) { fail(e); return null; } };
  V.users = async (view) => {
    const r = await sb.from('staff').select('*').order('created_at'); if (r.error) return fail(r.error);
    view.innerHTML = `<div class="tt"><h1>المستخدمون والصلاحيات</h1><button class="btn" id="ua">+ إضافة موظف</button></div><div class="stl" id="sl"></div><p class="mut">المالك له كل الصلاحيات دائماً ولا يمكن إيقافه أو حذفه. كلمات المرور لا تظهر لأي أحد بعد حفظها، تقدر فقط تغيّرها.</p>`;
    $('#sl').innerHTML = r.data.map((x) => { const me2 = x.user_id === me.id, own = x.role === 'owner'; return `<div class="pnl stc" data-u="${x.user_id}"><div class="sth"><div><b>${esc(x.email)}</b>${x.full_name ? ` <span class="mut">(${esc(x.full_name)})</span>` : ''}<br><small>${own ? '<span class="pill">مالك</span>' : '<span class="pill">موظف</span>'} ${me2 ? '<span class="pill">أنت</span>' : ''} ${x.active ? '' : '<span class="pill st-cancelled">موقوف</span>'}</small></div>${me2 || own ? '' : `<label class="sw"><input type="checkbox" data-a="${x.user_id}" ${x.active ? 'checked' : ''}> نشط</label>`}</div><p class="sps">${own ? '<b>كل الصلاحيات</b>' : permSummary(x.perms)}</p>${own ? '' : `<div class="sbn"><button class="btn sm" data-ep="${x.user_id}">الصلاحيات</button><button class="btn sm o" data-pw="${x.user_id}">تغيير كلمة المرور</button><button class="btn sm o" data-dl="${x.user_id}">حذف</button></div>`}</div>`; }).join('');
    const byId = (id) => r.data.find((x) => x.user_id === id);
    $$('[data-a]', view).forEach((c) => (c.onchange = async () => { const u = await sb.from('staff').update({ active: c.checked }).eq('user_id', c.dataset.a); if (u.error) { fail(u.error); c.checked = !c.checked; } else { toast(c.checked ? 'تم التفعيل' : 'تم الإيقاف'); V.users(view); } }));
    $$('[data-ep]', view).forEach((b) => (b.onclick = () => { const x = byId(b.dataset.ep); const m = modal(`<h2>صلاحيات ${esc(x.email)}</h2>${permMatrix(x.perms)}<p style="display:flex;gap:8px;margin-top:14px"><button class="btn" id="sv">حفظ</button><button class="btn o" id="cx">إغلاق</button></p>`, true); bindTpl(m); $('#cx', m).onclick = m.close; $('#sv', m).onclick = async () => { const u = await sb.from('staff').update({ perms: readMatrix(m), role: 'staff' }).eq('user_id', x.user_id); if (u.error) return fail(u.error); toast('تم حفظ الصلاحيات'); m.close(); V.users(view); }; }));
    $$('[data-pw]', view).forEach((b) => (b.onclick = () => { const x = byId(b.dataset.pw); const m = modal(`<h2>تغيير كلمة مرور ${esc(x.email)}</h2><p class="mut">اكتب كلمة المرور الجديدة (8 أحرف على الأقل). ما حدش هيقدر يشوفها بعد الحفظ.</p><div class="fg"><label>كلمة المرور الجديدة<input type="password" id="np" autocomplete="new-password"></label></div><p style="display:flex;gap:8px;margin-top:14px"><button class="btn" id="sv">حفظ</button><button class="btn o" id="cx">إغلاق</button></p>`); $('#cx', m).onclick = m.close; $('#sv', m).onclick = async () => { const j = await adminFn({ action: 'set_password', user_id: x.user_id, password: $('#np', m).value }); if (j) { toast('تم تغيير كلمة المرور'); m.close(); } }; }));
    $$('[data-dl]', view).forEach((b) => (b.onclick = () => { const x = byId(b.dataset.dl); const m = modal(`<h2>حذف ${esc(x.email)}؟</h2><p class="mut">هيتمسح حساب الموظف نهائياً ومش هيقدر يدخل تاني. سجل عملياته السابقة يفضل محفوظ.</p><p style="display:flex;gap:8px;margin-top:14px"><button class="btn" id="sv">نعم، احذف</button><button class="btn o" id="cx">إلغاء</button></p>`); $('#cx', m).onclick = m.close; $('#sv', m).onclick = async () => { const j = await adminFn({ action: 'delete', user_id: x.user_id }); if (j) { toast('تم الحذف'); m.close(); V.users(view); } }; }));
    $('#ua').onclick = () => { const m = modal(`<h2>إضافة موظف</h2><div class="fg"><label>الإيميل<input type="email" id="ne" autocomplete="off"></label><label>الاسم (اختياري)<input id="nn"></label><label>كلمة المرور (8 أحرف على الأقل)<input type="password" id="npw" autocomplete="new-password"></label></div><h3>الصلاحيات</h3>${permMatrix({})}<p style="display:flex;gap:8px;margin-top:14px"><button class="btn" id="sv">إضافة</button><button class="btn o" id="cx">إغلاق</button></p>`, true); bindTpl(m); $('#cx', m).onclick = m.close; $('#sv', m).onclick = async () => { const j = await adminFn({ action: 'create', email: $('#ne', m).value, full_name: $('#nn', m).value, password: $('#npw', m).value, perms: readMatrix(m) }); if (j) { toast('تمت إضافة الموظف'); m.close(); V.users(view); } }; };
  };
  V.visitors = async (view) => {
    const r = await sb.from('events').select('*').order('at', { ascending: false }).limit(500); if (r.error) return fail(r.error);
    const rows = r.data.map((x) => ({ ...x, src: (x.utm && x.utm.utm_source) || 'direct', ss: (x.session_id || '').slice(0, 8) }));
    view.innerHTML = `<div class="tt"><h1>الزوار والتتبع</h1></div><p class="mut">آخر 500 حدث من الزوار اللي وافقوا على ملفات تتبع الإحصائيات. قرار الموافقة نفسه بيتخزن في متصفح الزائر فقط.</p><div class="pnl" id="tb"></div>`;
    dtable($('#tb'), { rows, per: 30, searchKeys: ['name', 'ss', 'src'], filters: [{ k: 'name', l: 'كل الأحداث', opts: ['PageView', 'ViewContent', 'Search', 'AddToCart', 'InitiateCheckout', 'BuyNowClick', 'Purchase'].map((n) => [n, n]) }], cols: [{ k: 'at', l: 'الوقت', f: (x) => dt(x.at) }, { k: 'name', l: 'الحدث' }, { k: 'ss', l: 'الجلسة' }, { k: 'src', l: 'المصدر' }, { k: 'value', l: 'القيمة', f: (x) => (x.value ? money(x.value) : '') }] });
  };
  V.audit = async (view) => {
    const r = await sb.from('audit_log').select('*').order('at', { ascending: false }).limit(500); if (r.error) return fail(r.error);
    const rows = r.data.map((x) => ({ ...x, d: JSON.stringify(x.details || {}).slice(0, 160) }));
    view.innerHTML = `<div class="tt"><h1>سجل العمليات</h1></div><div class="pnl" id="tb"></div>`;
    dtable($('#tb'), { rows, per: 30, searchKeys: ['action', 'actor_email', 'entity', 'd'], filters: [{ k: 'source', l: 'كل المصادر', opts: [['panel', 'لوحة التحكم'], ['ai', 'المساعد الذكي'], ['system', 'النظام']] }], cols: [{ k: 'at', l: 'الوقت', f: (x) => dt(x.at) }, { k: 'actor_email', l: 'المسؤول', f: (x) => esc(x.actor_email || 'النظام') }, { k: 'source', l: 'المصدر' }, { k: 'action', l: 'الإجراء' }, { k: 'entity_id', l: 'المعرف', f: (x) => esc((x.entity_id || '').slice(0, 8)) }, { k: 'd', l: 'تفاصيل', s: false, f: (x) => `<small>${esc(x.d)}</small>` }] });
  };


  /* ---------- NEW ORDER ALERTS (badge + sound + browser notification) ---------- */
  function startAlerts() {
    if (!allowed('orders')) return;
    let last = null, ctx = null; const snd = () => localStorage.getItem('tz_snd') !== '0';
    const unlock = () => { try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) {} };
    document.addEventListener('pointerdown', unlock, { once: false });
    const beep = () => { if (!snd()) return; unlock(); if (!ctx) return; [[880, 0], [1175, 0.18], [1568, 0.36]].forEach(([f, t]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.35, ctx.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.22); o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.25); }); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); };
    const sndb = document.createElement('button'); sndb.id = 'sndb'; sndb.className = 'bell'; sndb.type = 'button'; const paint = () => { sndb.textContent = snd() ? '🔊' : '🔇'; sndb.title = snd() ? 'صوت التنبيه شغال' : 'صوت التنبيه متوقف'; }; paint();
    sndb.onclick = () => { localStorage.setItem('tz_snd', snd() ? '0' : '1'); paint(); unlock(); if (snd()) { beep(); if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } };
    const mt = document.querySelector('.mtop'); if (mt) mt.appendChild(sndb); const sbn = document.querySelector('#sb h3'); if (sbn) sbn.appendChild(sndb.cloneNode(true)).onclick = sndb.onclick;
    const tick = async () => {
      const r = await sb.from('orders').select('order_no,customer_name,total,status').order('order_no', { ascending: false }).limit(15); if (r.error) return;
      const np = r.data.filter((o) => o.status === 'pending').length; const mx = r.data[0] ? r.data[0].order_no : 0;
      const fresh = last === null ? [] : r.data.filter((o) => o.order_no > last);
      last = Math.max(last || 0, mx);
      document.title = (np ? '(' + np + ') ' : '') + 'TOP ZERO | لوحة التحكم';
      const a = document.querySelector('#sb a[data-t="orders"]'); if (a) { let b = a.querySelector('.nb'); if (!b) { b = document.createElement('b'); b.className = 'nb'; a.appendChild(b); } b.textContent = np || ''; b.hidden = !np; }
      const tb = document.querySelector('[data-tile="orders"] .tb'); if (tb) { tb.textContent = np || ''; tb.hidden = !np; }
      if (fresh.length) {
        fresh.forEach((o) => toast('🛒 طلب جديد #' + o.order_no + ' - ' + o.customer_name + ' - ' + money(o.total)));
        beep(); if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification('طلب جديد #' + fresh[0].order_no, { body: fresh[0].customer_name + ' - ' + money(fresh[0].total), icon: '../assets/logo-new.svg' });
        if (!document.querySelector('.mdl') && ['orders', 'home', ''].includes(location.hash.slice(1))) window.dispatchEvent(new HashChangeEvent('hashchange'));
      }
    };
    tick(); setInterval(tick, 20000);
  }

  /* ---------- SOLD-OUT ALERTS (bell panel + notification bar + home panel) ---------- */
  let SO = { seen: null, alerts: [] };
  const soSave = async () => { try { await sb.from('settings').upsert({ key: 'private_soldout', value: SO, updated_at: new Date().toISOString() }); } catch (e) {} };
  const soUnread = () => SO.alerts.filter((a) => !a.read).length;
  const soBeep = () => { if (localStorage.getItem('tz_snd') === '0') return; try { const c = new (window.AudioContext || window.webkitAudioContext)(); [[660, 0], [440, 0.16]].forEach(([f, t]) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, c.currentTime + t); g.gain.exponentialRampToValueAtTime(0.3, c.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t + 0.2); o.connect(g); g.connect(c.destination); o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.22); }); } catch (e) {} if (navigator.vibrate) navigator.vibrate([120, 80, 120]); };
  function soPaint() {
    const n = soUnread(); const b = document.getElementById('bell');
    if (b) { let t = b.querySelector('.nb'); if (!t) { t = document.createElement('b'); t.className = 'nb'; b.appendChild(t); } t.textContent = n || ''; t.hidden = !n; b.title = n ? n + ' إشعار' : 'الإشعارات'; }
    soBar();
  }
  function soBar() {
    let b = document.getElementById('tzbar'); const n = soUnread(); const mn = document.querySelector('.mn');
    if (!n || !mn) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'tzbar'; b.className = 'nbar'; mn.insertBefore(b, document.getElementById('vw')); }
    const names = SO.alerts.filter((a) => !a.read).slice(0, 3).map((a) => a.name).join('، ');
    b.innerHTML = `<span>⚠️ خلص من المخزون: ${esc(names)}${n > 3 ? ' (+' + (n - 3) + ')' : ''}</span><span class="nbx"><button class="btn sm" id="tzbo">عرض</button><button class="x" id="tzbx" aria-label="إغلاق">✕</button></span>`;
    const o = document.getElementById('tzbo'); if (o) o.onclick = () => soPanel(true);
    const x = document.getElementById('tzbx'); if (x) x.onclick = () => b.remove();
  }
  function soPanel(keepOpen) {
    const old = document.getElementById('npanel'); if (old) { old.remove(); if (!keepOpen) return; }
    const p = document.createElement('div'); p.id = 'npanel'; p.className = 'npanel';
    const list = SO.alerts.slice().reverse();
    p.innerHTML = `<div class="nh"><b>الإشعارات</b><button class="x" id="npc" aria-label="إغلاق">✕</button></div><div class="nl">${list.length ? list.map((a) => `<div class="ni ${a.read ? '' : 'un'}"><div><b>${esc(a.name)}</b><small>خلص من المخزون • ${dt(a.at)}</small></div><button class="btn o sm" data-done="${esc(a.id)}">${a.read ? 'مقروء' : 'تم'}</button></div>`).join('') : '<p class="mut" style="padding:12px">مفيش إشعارات.</p>'}</div>${list.length ? '<div class="nf"><button class="btn o sm" id="npall">تحديد الكل كمقروء</button><button class="btn o sm" id="npclr">مسح المقروء</button></div>' : ''}`;
    document.body.appendChild(p);
    const c = document.getElementById('npc'); if (c) c.onclick = () => p.remove();
    p.querySelectorAll('[data-done]').forEach((b) => (b.onclick = async () => { const a = SO.alerts.find((x) => x.id === b.dataset.done); if (a) { a.read = true; await soSave(); soPaint(); soPanel(true); } }));
    const al = document.getElementById('npall'); if (al) al.onclick = async () => { SO.alerts.forEach((a) => (a.read = true)); await soSave(); soPaint(); soPanel(true); };
    const cl = document.getElementById('npclr'); if (cl) cl.onclick = async () => { SO.alerts = SO.alerts.filter((a) => !a.read); await soSave(); soPaint(); soPanel(true); };
  }
  async function soHome() {
    const box = document.getElementById('sohome'); if (!box) return;
    const [av, pr] = await Promise.all([sb.from('variant_availability').select('product_id,available'), sb.from('products').select('id,name_ar,name_en,status')]);
    if (av.error || pr.error) return;
    const tot = {}; (av.data || []).forEach((r) => { tot[r.product_id] = (tot[r.product_id] || 0) + (r.available || 0); });
    const out = (pr.data || []).filter((p) => p.status === 'out_of_stock' || tot[p.id] === 0);
    box.innerHTML = out.length ? `<div class="pnl"><h3>⚠️ منتجات خلصت (ظاهرة للعملاء باسم «غير متوفر»)</h3><p class="mut" style="margin-top:0">المنتج بيفضل ظاهر في المتجر باسم «غير متوفر» لحد ما تحذفه من قسم المنتجات.</p><table class="tbl"><tr><th>المنتج</th><th>الحالة</th></tr>${out.slice(0, 20).map((p) => `<tr><td>${esc(p.name_ar || p.name_en)}</td><td><span class="pill st-cancelled">غير متوفر</span></td></tr>`).join('')}</table></div>` : `<div class="pnl"><h3>المخزون</h3><p class="mut">كل المنتجات متوفرة دلوقتي.</p></div>`;
  }
  function startStockAlerts() {
    const bell = document.createElement('button'); bell.id = 'bell'; bell.className = 'bell'; bell.type = 'button'; bell.textContent = '🔔'; bell.title = 'الإشعارات';
    bell.onclick = () => soPanel();
    const mt = document.querySelector('.mtop'); if (mt) mt.appendChild(bell);
    const sbn = document.querySelector('#sb h3'); if (sbn) { const c = document.createElement('button'); c.className = 'bell'; c.type = 'button'; c.textContent = '🔔'; c.onclick = () => soPanel(); sbn.appendChild(c); }
    let first = true;
    const tick = async () => {
      const [av, pr] = await Promise.all([sb.from('variant_availability').select('product_id,available'), sb.from('products').select('id,name_ar,name_en')]);
      if (av.error || pr.error) return;
      const tot = {}; (av.data || []).forEach((r) => { tot[r.product_id] = (tot[r.product_id] || 0) + (r.available || 0); });
      const nm = {}; (pr.data || []).forEach((p) => { nm[p.id] = p.name_ar || p.name_en || 'منتج'; });
      if (SO.seen === null) { try { const r = await sb.from('settings').select('value').eq('key', 'private_soldout').maybeSingle(); const v = r.data && r.data.value; if (v && v.seen) SO = { seen: v.seen, alerts: v.alerts || [] }; } catch (e) {} }
      const prev = SO.seen || {}, fresh = [];
      Object.keys(tot).forEach((pid) => { const now = tot[pid], was = prev[pid]; if (now <= 0 && (was === undefined || was > 0) && !SO.alerts.some((a) => a.pid === pid && !a.read)) fresh.push(pid); });
      SO.alerts = SO.alerts.filter((a) => tot[a.pid] !== undefined && !(tot[a.pid] > 0));
      fresh.forEach((pid) => SO.alerts.push({ id: 'a' + Date.now() + Math.random().toString(36).slice(2, 6), pid, name: nm[pid] || 'منتج', at: new Date().toISOString(), read: false }));
      SO.seen = tot;
      if (fresh.length && !first) { soBeep(); toast('⚠️ خلص من المخزون: ' + fresh.map((pid) => nm[pid] || 'منتج').join('، ')); if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification('منتج خلص من المخزون', { body: fresh.map((pid) => nm[pid] || 'منتج').join('، '), icon: '../assets/logo-new.svg' }); }
      first = false;
      if (fresh.length) await soSave();
      soPaint();
    };
    tick(); setInterval(tick, 30000);
  }

  /* ---------- VIEW-ONLY LOCK (server RLS is the real guard; this hides the controls) ---------- */
  (() => { const keep = (e) => (!e.closest('.mdl') && e.closest('.toolbar,#sb,.mtop,.pager')) || e.matches('#pp,#pn,#cx,[data-keep]') || /^(إغلاق|إلغاء|✕|×|طباعة|فاتورة|إيصال)/.test(e.textContent.trim());
    const lock = (n) => { if (!window.__ro || n.nodeType !== 1) return; n.querySelectorAll('button,input,select,textarea').forEach((e) => { if (keep(e)) return; if (e.tagName === 'BUTTON') e.style.display = 'none'; else e.disabled = true; }); if (n.matches && n.matches('button') && !keep(n)) n.style.display = 'none'; };
    new MutationObserver((ms) => { ms.forEach((m) => m.addedNodes.forEach(lock)); const v = document.getElementById('vw'); if (v && window.__ro && !document.getElementById('rob')) { const b = document.createElement('div'); b.id = 'rob'; b.className = 'msg'; b.textContent = 'وضع المشاهدة فقط: مسموحلك تشوف القسم ده بس بدون تعديل.'; v.prepend(b); } if (!window.__ro) { const b = document.getElementById('rob'); if (b) b.remove(); } }).observe(document.body, { childList: true, subtree: true }); })();

  /* ---------- SHELL ---------- */
  async function shell() {
    const nav = TABS.filter((t) => allowed(t[2])); const cur = () => (location.hash.slice(1) || 'home');
    root.innerHTML = `<div class="lay"><aside class="sb" id="sb"><h3><img src="../assets/logo-new.svg" alt="">TOP ZERO</h3>${nav.map((t) => `<a data-t="${t[0]}" href="#${t[0]}"><i>${ICO[t[0]] || '•'}</i><span>${t[1]}</span></a>`).join('')}<hr style="border-color:#222"><a id="lo">تسجيل الخروج (${esc(me.email)} - ${ROLES[role]})</a><div class="admcr" dir="ltr">Designed by Eng. Hassan Elgrgawye</div></aside><div class="ov" id="ov"></div><main class="mn"><div class="mtop"><button class="mbtn" id="mb" aria-label="القائمة">☰</button><b id="mt">TOP ZERO</b></div><a class="bkh" id="bkh" href="#home" hidden>← الرئيسية</a><div id="vw"></div></main></div>`;
    const sbx = $('#sb'), ovx = $('#ov'); const setOpen = (o) => { sbx.classList.toggle('open', o); ovx.classList.toggle('on', o); }; $('#mb').onclick = () => setOpen(!sbx.classList.contains('open')); ovx.onclick = () => setOpen(false); sbx.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
    $('#lo').onclick = async () => { await sb.auth.signOut(); location.reload(); };
    const go = async () => { const k = cur(); const t = nav.find((x) => x[0] === k) || nav[0]; $$('.sb a[data-t]').forEach((a) => a.classList.toggle('on', a.dataset.t === t[0])); $('#sb').classList.remove('open'); $('#ov').classList.remove('on'); $('#mt').textContent = t[1]; $('#bkh').hidden = t[0] === 'home'; window.scrollTo(0, 0); if (chan && t[0] !== 'chats') { sb.removeChannel(chan); chan = null; } const v = $('#vw'); window.__ro = role !== 'owner' && t[2] && t[2] !== 'owner' && lvl(t[2]) === 'view'; v.innerHTML = '<p class="mut">جاري التحميل...</p>'; try { await V[t[0]](v); } catch (e) { fail(e); } };
    window.onhashchange = go; go(); startAlerts(); startStockAlerts();
  }
  function loginView(msg2) {
    root.innerHTML = `<div class="login"><h2 style="margin-top:0">لوحة تحكم TOP ZERO</h2><form class="f" id="lf"><input type="email" id="le" placeholder="الإيميل" required><input type="password" id="lp" placeholder="كلمة المرور" required><div id="lm">${msg2 ? `<div class="msg err">${esc(msg2)}</div>` : ''}</div><button class="btn block">دخول</button></form><p class="mut c" style="font-size:12px">هذه الصفحة للمسؤولين فقط. الدخول بإيميل وكلمة مرور.</p></div>`;
    $('#lf').onsubmit = async (e) => { e.preventDefault(); const r = await sb.auth.signInWithPassword({ email: $('#le').value, password: $('#lp').value }); if (r.error) return ($('#lm').innerHTML = `<div class="msg err">${esc(r.error.message)}</div>`); boot(); };
  }
  function applyTheme(th) {
    th = th || {};
    const hx = (h) => { h = String(h || '').trim(); if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(h)) return null; if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; return h.toLowerCase(); };
    const rg = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const mx = (a, b, t) => { const A = rg(a), B = rg(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
    const accent = hx(th.accent) || '#b8f43c', dark = hx(th.dark) || '#0b0b0b', bg = hx(th.bg) || '#ffffff';
    const accent2 = hx(th.accent2) || mx(accent, '#000000', 0.18), red = hx(th.red) || '#e11d2e';
    const lum = (h) => { const c = rg(h).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const r = document.documentElement.style;
    r.setProperty('--lime', accent); r.setProperty('--lime-d', accent2); r.setProperty('--fg', dark); r.setProperty('--bg', bg); r.setProperty('--red', red);
    r.setProperty('--on-lime', lum(accent) > 0.45 ? dark : bg);
    r.setProperty('--lime-soft', mx(bg, accent, 0.12));
    r.setProperty('--line', mx(bg, dark, 0.10)); r.setProperty('--soft', mx(bg, dark, 0.03)); r.setProperty('--mut', mx(bg, dark, 0.60));
    r.setProperty('--bg-rgb', rg(bg).join(',')); r.setProperty('--fg-rgb', rg(dark).join(','));
    if (th.font) {
      if (!document.getElementById('tzfont')) { const l = document.createElement('link'); l.id = 'tzfont'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(th.font).replace(/%20/g, '+') + ':wght@400;600;700;800&display=swap'; document.head.appendChild(l); }
      document.body.style.fontFamily = "'" + th.font + "','Cairo','Inter',system-ui,sans-serif";
    }
  }
  async function boot() {
    const { data } = await sb.auth.getSession(); if (!data.session) return loginView();
    me = data.session.user; const r = await sb.rpc('my_role'); role = r.data; const pr = await sb.rpc('my_perms'); perms = pr.data || {};
    try { const th = await sb.from('settings').select('value').eq('key', 'theme').maybeSingle(); applyTheme((th.data && th.data.value) || {}); } catch (e) { }
    if (!role) { root.innerHTML = `<div class="login"><h2>ما عندكش صلاحية دخول</h2><p>الحساب: ${esc(me.email)}</p><p class="mut">لو ده أول مرة تجهز المتجر وما فيش مالك لسه، اضغط الزر لتصبح المالك. هيشتغل مرة واحدة فقط.</p><button class="btn block" id="co">أنا مالك المتجر</button> <button class="btn o block mt" id="lo2">خروج</button></div>`; $('#lo2').onclick = async () => { await sb.auth.signOut(); location.reload(); }; $('#co').onclick = async () => { const x = await sb.rpc('claim_owner'); if (x.error) return fail(x.error); location.reload(); }; return; }
    shell();
  }
  boot();
})();
