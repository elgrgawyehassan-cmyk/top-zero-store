/* TOP ZERO storefront pages */
(function () {
  const TZ = window.TZ, $ = TZ.$, esc = TZ.esc, t = TZ.t;
  const page = document.body.dataset.page;
  const STEPS = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];
  const msg = (el, text, cls) => { el.innerHTML = text ? `<div class="msg ${cls || ''}">${esc(text)}</div>` : ''; };
  const ERR = { cart_empty: ['السلة فاضية', 'Cart is empty'], out_of_stock: ['الكمية المطلوبة غير متوفرة: ', 'Not enough stock: '], product_unavailable: ['المنتج غير متاح: ', 'Product unavailable: '], shipping_unavailable: ['الشحن لهذه المحافظة غير متاح حالياً', 'Shipping to this governorate is unavailable'], coupon_invalid: ['كود الخصم غير صحيح', 'Invalid coupon'], coupon_expired: ['كود الخصم منتهي', 'Coupon expired'], coupon_not_started: ['كود الخصم لم يبدأ بعد', 'Coupon not active yet'], coupon_exhausted: ['كود الخصم استُنفد', 'Coupon fully used'], coupon_min_order: ['الحد الأدنى للطلب لهذا الكود: ', 'Minimum order for this coupon: '], coupon_not_for_you: ['هذا الكود غير متاح لحسابك', 'This coupon is not for your account'], coupon_per_customer_limit: ['وصلت للحد الأقصى لاستخدام الكود', 'You reached this coupon\'s limit'], coupon_not_applicable: ['الكود لا ينطبق على منتجات السلة', 'Coupon does not apply to these items'], name_required: ['اكتب الاسم', 'Name required'], phone_invalid: ['رقم الموبايل غير صحيح', 'Invalid phone'], address_required: ['اكتب العنوان بالتفصيل', 'Address required'], slow_down: ['اتعمل طلب بنفس الرقم من ثواني. استنى شوية وجرب تاني', 'An order with this number was just placed. Wait a moment and try again'], daily_limit: ['وصلت للحد الأقصى للطلبات النهاردة. كلمنا واتساب وهنظبطها', 'Daily order limit reached. Contact us on WhatsApp'], too_fast: ['جرب تاني بعد ثواني', 'Please try again in a few seconds'] };
  const errText = (e) => { const m = String((e && e.message) || e); const k = Object.keys(ERR).find((x) => m.includes(x)); if (!k) return t('err'); const tail = m.includes(k + ':') ? m.split(k + ':')[1].trim() : ''; return ERR[k][TZ.lang === 'ar' ? 0 : 1] + (k.match(/out_of_stock|product_unavail|min_order/) ? tail : ''); };
  const tracker = (status, hist) => { const bad = status === 'cancelled' || status === 'returned'; const idx = STEPS.indexOf(status); return `<div class="trk ${bad ? 'bad' : ''}">${bad ? `<div class="s cur"><i>✕</i>${t('status_' + status)}</div>` : STEPS.map((s, i) => `<div class="s ${i < idx ? 'done' : i === idx ? 'cur' : ''}"><i>${i <= idx ? '✓' : i + 1}</i>${t('status_' + s)}</div>`).join('')}</div>`; };
  const seo = (title, desc, img) => { const _st = (TZ.settingsCache && TZ.settingsCache.store) || {}; document.title = title + ' | ' + (_st.seo_suffix || 'TOP ZERO'); if (!desc) desc = (TZ.lang === 'ar' ? _st.seo_desc_ar : _st.seo_desc_en) || ''; if (!img && _st.og_image) img = _st.og_image; const set = (sel, attr, v, mk) => { let e = document.querySelector(sel); if (!e) { e = document.createElement(mk[0]); mk[1](e); document.head.appendChild(e); } e.setAttribute(attr, v); }; set('meta[name=description]', 'content', desc || '', ['meta', (e) => e.name = 'description']); set('meta[property="og:title"]', 'content', title, ['meta', (e) => e.setAttribute('property', 'og:title')]); set('meta[property="og:description"]', 'content', desc || '', ['meta', (e) => e.setAttribute('property', 'og:description')]); if (img) set('meta[property="og:image"]', 'content', img, ['meta', (e) => e.setAttribute('property', 'og:image')]); const base = TZ.cfg('SITE_URL'); if (base) set('link[rel=canonical]', 'href', base.replace(/\/$/, '') + '/' + location.pathname.split('/').pop() + location.search.replace(/[?&]utm_[^&]*/g, ''), ['link', (e) => e.rel = 'canonical']); };
  const cid = (c, all) => [c.id, ...all.filter((x) => x.parent_id === c.id).map((x) => x.id)];

  /* ---------- HOME ---------- */
  const PAGES = {};
  PAGES.index = async () => {
    const s = await TZ.settings(), h = s.home || {}, hero = h.hero || {}, cats = await TZ.categories();
    seo(TZ.L(s.store, 'name') + ' - ' + TZ.L(s.store, 'tagline'), TZ.L(h, 'about'));
    const [nw, best, feat, sale] = await Promise.all([TZ.products({ sort: 'new', limit: 40 }), TZ.products({ sort: 'best' }), TZ.products({ flag: 'featured' }), TZ.products({ flag: 'sale' })]);
    const grid = (a) => `<div class="grid">${a.slice(0, 8).map(TZ.card).join('')}</div>`;
    const sec = (title, a, href) => a.length ? `<section class="sec"><h2 class="reveal">${title}<a href="${href || 'v2-shop.html'}">${t('viewAll')}</a></h2>${grid(a)}</section>` : '';
    const parts = {
      categories: () => `<section class="sec"><h2 class="reveal">${t('cats')}</h2><div class="cats">${cats.filter((c) => !c.parent_id).map((c) => `<a class="reveal" href="v2-shop.html?cat=${c.slug}">${esc(TZ.L(c, 'name'))}</a>`).join('')}</div></section>`,
      new: () => sec(t('latest'), nw), best: () => sec(t('bestSellers'), best.filter((p) => p.sold_count > 0).length ? best.filter((p) => p.sold_count > 0) : []),
      featured: () => sec(t('featured'), feat), sale: () => sec(t('offers'), sale, 'v2-shop.html?flag=sale'),
      about: () => `<section class="sec reveal c"><h2 style="justify-content:center">${esc(TZ.L(s.store, 'name'))}</h2><p style="max-width:640px;margin:auto">${esc(TZ.L(h, 'about'))}</p><p><a class="btn o" href="v2-about.html">${t('about')}</a></p></section>`,
      social: () => `<section class="sec reveal c"><h2 style="justify-content:center">${t('followUs')}</h2>${TZ.soc(s.store, 'big')}</section>`
    };
    const heroImg = hero.image || '';
    $('#app').innerHTML = `<div class="wrap"><div class="hero reveal${heroImg ? ' hasimg' : ''}" style="${heroImg ? `background-image:url('${esc(heroImg)}')` : ''}"><div class="in"><h1>${esc(TZ.L(hero, 'title'))}</h1><p>${esc(TZ.L(hero, 'sub'))}</p><a class="btn" href="${esc(hero.link || 'v2-shop.html')}">${esc(TZ.L(hero, 'btn'))}</a></div></div>${TZ.trust()}${(h.sections || []).filter((x) => x.on && parts[x.id]).map((x) => parts[x.id]()).join('')}</div>`;
    TZ.reveal();
  };

  /* ---------- SHOP / SEARCH / CATEGORY ---------- */
  PAGES.shop = async () => {
    const cats = await TZ.categories(), slug = TZ.qs('cat'), q = TZ.qs('q') || '', sort = TZ.qs('sort') || 'new', flag = TZ.qs('flag');
    const cur = cats.find((c) => c.slug === slug), o = { sort, q, flag };
    if (cur) o.cats = cid(cur, cats);
    const rows = await TZ.products(o);
    seo(q ? t('search') + ': ' + q : cur ? TZ.L(cur, 'name') : t('all'), '');
    if (q) TZ.track('Search', { fb: { search_string: q } });
    const url = (p) => { const u = new URLSearchParams(location.search); Object.entries(p).forEach(([k, v]) => (v ? u.set(k, v) : u.delete(k))); return 'v2-shop.html?' + u; };
    const tree = cats.filter((c) => !c.parent_id).map((c) => `<a class="${slug === c.slug ? 'on' : ''}" href="${url({ cat: c.slug, q: '' })}">${esc(TZ.L(c, 'name'))}</a>${cats.filter((x) => x.parent_id === c.id).map((x) => `<a class="sub ${slug === x.slug ? 'on' : ''}" href="${url({ cat: x.slug, q: '' })}">${esc(TZ.L(x, 'name'))}</a>`).join('')}`).join('');
    $('#app').innerHTML = `<div class="wrap"><div class="shop"><aside class="side"><a class="${!slug ? 'on' : ''}" href="v2-shop.html">${t('all')}</a>${tree}</aside><div><div class="bar"><b>${esc(q ? '"' + q + '"' : cur ? TZ.L(cur, 'name') : t('all'))} <span class="mut" id="pcnt">(${rows.length})</span></b><select id="so"><option value="new">${t('newest')}</option><option value="best">${t('best')}</option><option value="asc">${t('priceAsc')}</option><option value="desc">${t('priceDesc')}</option></select></div><div class="fbar" id="fbar"></div>${rows.length ? `<div class="grid" id="pgrid">${rows.map(TZ.card).join('')}</div>` : `<p class="c mut">${t('noProducts')}</p>`}</div></div></div>`;
    $('#so').value = sort; $('#so').onchange = (e) => (location.href = url({ sort: e.target.value }));

    /* client-side filters: size, price band, in-stock */
    const sz = [...new Set(rows.flatMap((p) => (p.product_variants || []).map((v) => v.size)).filter((x) => x && x !== '-'))];
    const A = TZ.lang === 'ar'; const bands = [[0, 600, A ? 'أقل من ٦٠٠ ج.م' : 'Under 600'], [600, 1200, A ? '٦٠٠ – ١٢٠٠ ج.م' : '600 - 1200'], [1200, 1e9, A ? 'فوق ١٢٠٠ ج.م' : 'Over 1200']];
    let fS = '', fB = -1, fStk = false;
    const fb = $('#fbar');
    fb.innerHTML = `<div class="chips">${sz.map((x) => `<button class="chip" data-sz="${esc(x)}">${esc(x)}</button>`).join('')}</div><div class="chips">${bands.map(([a, b, lb], i) => `<button class="chip" data-b="${i}">${lb}</button>`).join('')}<label class="chip"><input type="checkbox" id="fstk"> ${TZ.lang === 'ar' ? 'المتوفر فقط' : 'In stock only'}</label></div>`;
    const paint = () => {
      const list = rows.filter((p) => {
        const vs = p.product_variants || [];
        if (fS && !vs.some((v) => v.size === fS && v.n > 0)) return false;
        if (fB >= 0 && (+p.price < bands[fB][0] || +p.price > bands[fB][1])) return false;
        if (fStk && !vs.some((v) => v.n > 0)) return false;
        return true;
      });
      const g = $('#pgrid'); if (g) g.innerHTML = list.length ? list.map(TZ.card).join('') : `<p class="c mut">${t('noProducts')}</p>`;
      const c = $('#pcnt'); if (c) c.textContent = '(' + list.length + ')';
      TZ.$$('#fbar .chip').forEach((x) => { x.classList.toggle('on', (x.dataset.sz && x.dataset.sz === fS) || (x.dataset.b !== undefined && +x.dataset.b === fB)); });
      TZ.reveal();
    };
    TZ.$$('#fbar [data-sz]').forEach((b) => (b.onclick = () => { fS = fS === b.dataset.sz ? '' : b.dataset.sz; paint(); }));
    TZ.$$('#fbar [data-b]').forEach((b) => (b.onclick = () => { const i = +b.dataset.b; fB = fB === i ? -1 : i; paint(); }));
    const st = $('#fstk'); if (st) st.onchange = () => { fStk = st.checked; paint(); };
    TZ.reveal();
  };

  /* ---------- PRODUCT + LANDING PAGE ---------- */
  async function product(lp) {
    const slug = TZ.qs('p'); const [p] = await TZ.products({ slug });
    if (!p) { $('#app').innerHTML = `<div class="wrap c sec"><p>${t('noProducts')}</p><a class="btn" href="v2-shop.html">${t('shop')}</a></div>`; return; }
    const av = await TZ.availability([p.id]); const vs = p.product_variants.map((v) => ({ ...v, n: av[v.id] ?? 0 }));
    const colors = [...new Set(vs.map((v) => v.color))], SO = ['XS','S','M','L','XL','XXL','2XL','3XL','4XL'], sizes = [...new Set(vs.map((v) => v.size))].sort((x, y) => { const i = SO.indexOf(x), j = SO.indexOf(y); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || String(x).localeCompare(String(y), undefined, { numeric: true }); });
    let col = colors.length === 1 ? colors[0] : ((vs.find((v) => v.n > 0) || vs[0] || {}).color || null), siz = sizes.length === 1 ? sizes[0] : null, qty = 1;
    const cl = TZ.colorList(p), imgs = TZ.imgs(p), d = TZ.pct(p), name = TZ.L(p, 'name'), desc = TZ.L(p, 'desc'), feats = (TZ.L(p, 'features') || '').split('\n').filter(Boolean);
    seo(name, (desc || '').slice(0, 155), imgs[0]);
    const base = TZ.cfg('SITE_URL') || location.origin;
    let ld = document.getElementById('ld'); if (!ld) { ld = document.createElement('script'); ld.type = 'application/ld+json'; ld.id = 'ld'; document.head.appendChild(ld); }
    ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name: p.name_en, description: p.desc_en || '', sku: p.sku || undefined, image: imgs, offers: { '@type': 'Offer', priceCurrency: 'EGP', price: p.price, availability: vs.some((v) => v.n > 0) && p.status === 'active' ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', url: base + '/v2-product.html?p=' + p.slug } });
    TZ.track('ViewContent', { product_id: p.id, fb: { content_ids: [p.id], content_name: p.name_en, content_type: 'product', value: p.price, currency: 'EGP' } });
    const { data: rs } = TZ.demo ? { data: [] } : await TZ.db.from('reviews').select('rating,body,author_name,created_at').eq('product_id', p.id).eq('status', 'approved').order('created_at', { ascending: false });
    const avg = rs && rs.length ? (rs.reduce((a, b) => a + b.rating, 0) / rs.length).toFixed(1) : 0;
    const rel = (await TZ.products({ cats: p.category_id ? [p.category_id] : undefined, sort: 'best' })).filter((x) => x.id !== p.id).slice(0, 4);
    const stars = (n) => '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));
    const oos = p.status !== 'active';
    $('#app').innerHTML = `<div class="wrap ${lp ? 'lp' : ''}"><div class="pd"><div class="gal"><div class="main">${d ? `<span class="disc">-${d}%</span>` : ''}<img id="mi" src="${esc(imgs[0] || TZ.cfg('LOGO'))}" alt="${esc(name)}"></div><div class="thumbs">${imgs.map((u, i) => `<img src="${esc(u)}" class="${i ? '' : 'on'}" data-i="${i}">`).join('')}</div></div>
    <div><h1 style="margin:0">${esc(name)}</h1><p class="mut">${p.sku ? 'SKU: ' + esc(p.sku) : ''} ${avg ? `<span class="stars">${stars(avg)}</span> ${avg} (${rs.length})` : ''}</p>
    <div class="pr" id="prr" style="font-size:22px"><b>${TZ.money(p.price)}</b>${d ? `<s>${TZ.money(p.old_price)}</s><span class="pill st-cancelled">-${d}%</span>` : ''}</div>
    <p>${esc(desc || '')}</p>
    ${colors.length > 1 || colors[0] !== '-' ? `<b>${t('color')}</b> <span id="cn" class="mut"></span><div class="opt swo" id="oc">${colors.map((c) => { const k = cl.find((x) => x.name === c); return `<button data-c="${esc(c)}" title="${esc(c)}" aria-label="${esc(c)}" class="sw2 ${c === col ? 'on' : ''}" style="--c:${k ? k.hex : '#999'}"></button>`; }).join('')}</div>` : ''}
    ${sizes.length > 1 || sizes[0] !== '-' ? `<b>${t('size')}</b><div class="opt" id="os">${sizes.map((s) => `<button data-s="${esc(s)}" class="${s === siz ? 'on' : ''}">${esc(s)}</button>`).join('')}</div>` : ''}
    <div id="stk" class="mut"></div>
    <div style="margin:12px 0"><b>${t('qty')}</b> <span class="qty"><button id="qm">−</button><span id="qn">1</span><button id="qp">+</button></span></div>
    <div id="pm"></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" id="add" ${oos ? 'disabled' : ''}>${oos ? t('outStock') : t('addCart')}</button><button class="btn red" id="buy" ${oos ? 'disabled' : ''}>${t('buyNow')}</button><button class="btn o" id="shr">${t('share')}</button></div>${TZ.trust()}
    ${feats.length ? `<h3>${t('features')}</h3><ul>${feats.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}</div></div>
    <section class="sec"><h2>${t('reviews')}</h2>${rs && rs.length ? rs.map((r) => `<div class="box" style="margin-bottom:8px"><span class="stars">${stars(r.rating)}</span> <b>${esc(r.author_name || '')}</b><p style="margin:4px 0">${esc(r.body || '')}</p></div>`).join('') : `<p class="mut">${t('noReviews')}</p>`}<div id="rf"></div></section>
    ${rel.length ? `<section class="sec"><h2>${t('related')}</h2><div class="grid">${rel.map(TZ.card).join('')}</div></section>` : ''}</div>
    <div class="sticky-buy"><b id="sb2">${TZ.money(p.price)}</b><button class="btn red" id="buy2" ${oos ? 'disabled' : ''}>${t('buyNow')}</button></div>`;
    const sel = () => vs.find((v) => v.color === (col ?? v.color) && v.size === (siz ?? v.size) && (col || colors.length === 1) && (siz || sizes.length === 1));
    let curImgs = imgs; const curOld = () => { const v = sel(), c = cl.find((x) => x.name === col); return v && v.old_price !== null && v.old_price !== undefined ? +v.old_price : c && c.old !== undefined && c.old !== null ? c.old : p.old_price; }; const curPrice = () => { const v = sel(), c = cl.find((x) => x.name === col); return v && v.price !== null && v.price !== undefined ? +v.price : c ? c.price : +p.price; };
    const setGal = (list) => { curImgs = list.length ? list : imgs; $('#mi').src = curImgs[0] || TZ.cfg('LOGO'); $('.thumbs').innerHTML = curImgs.map((u, i) => `<img src="${esc(u)}" class="${i ? '' : 'on'}" data-i="${i}">`).join(''); TZ.$$('.thumbs img').forEach((i) => (i.onclick = () => { $('#mi').src = i.src; TZ.$$('.thumbs img').forEach((x) => x.classList.toggle('on', x === i)); })); };
    const onCol = () => { const c = cl.find((x) => x.name === col); setGal(c ? c.imgs : []); };
    const refresh = () => {
      const pc = curPrice(), po = curOld(), dd = po && po > pc ? Math.round((1 - pc / po) * 100) : 0; $('#prr').innerHTML = `<b>${TZ.money(pc)}</b>${dd ? `<s>${TZ.money(po)}</s><span class="pill st-cancelled">-${dd}%</span>` : ''}`; $('#sb2').textContent = TZ.money(pc); if ($('#cn')) $('#cn').textContent = col && col !== '-' ? col : '';
      TZ.$$('#os button').forEach((b) => { b.hidden = !!col && !vs.some((v) => v.color === col && v.size === b.dataset.s); b.classList.toggle('oos', !b.hidden && !vs.some((v) => v.size === b.dataset.s && v.n > 0 && (!col || v.color === col))); });
      $('#qn').textContent = qty;
      TZ.$$('#oc button').forEach((b) => { b.classList.toggle('on', b.dataset.c === col); b.disabled = !vs.some((v) => v.color === b.dataset.c && v.n > 0 && (!siz || v.size === siz)); });
      TZ.$$('#os button').forEach((b) => { b.classList.toggle('on', b.dataset.s === siz); b.disabled = !vs.some((v) => v.size === b.dataset.s && v.n > 0 && (!col || v.color === col)); });
      const v = sel(); $('#stk').textContent = v ? (v.n <= 0 ? t('outStock') : v.n <= 5 ? t('onlyLeft', { n: v.n }) : t('inStock')) : '';
    };
    TZ.$$('#oc button').forEach((b) => (b.onclick = () => { col = b.dataset.c; if (siz && sizes.length > 1 && !vs.some((v) => v.color === col && v.size === siz && v.n > 0)) siz = null; qty = 1; onCol(); refresh(); }));
    TZ.$$('#os button').forEach((b) => (b.onclick = () => { siz = b.dataset.s; refresh(); }));
    TZ.$$('.thumbs img').forEach((i) => (i.onclick = () => { $('#mi').src = i.src; TZ.$$('.thumbs img').forEach((x) => x.classList.toggle('on', x === i)); }));
    $('#qp').onclick = () => { const v = sel(); qty = Math.min(qty + 1, v ? Math.max(v.n, 1) : 99); refresh(); }; $('#qm').onclick = () => { qty = Math.max(1, qty - 1); refresh(); };
    const addNow = () => { const v = sel(); if (!v) { msg($('#pm'), t('pickOpts'), 'err'); return false; } if (v.n < qty) { msg($('#pm'), t('outStock'), 'err'); return false; } TZ.cart.add({ variant_id: v.id, product_id: p.id, slug: p.slug, name_ar: p.name_ar, name_en: p.name_en, color: v.color, size: v.size, price: curPrice(), image: curImgs[0] || imgs[0] || '', qty, max: v.n }); TZ.track('AddToCart', { product_id: p.id, value: curPrice() * qty, fb: { content_ids: [p.id], content_type: 'product', value: curPrice() * qty, currency: 'EGP' } }); return true; };
    $('#add').onclick = () => { if (addNow()) msg($('#pm'), t('added'), 'ok'); };
    const buy = () => { TZ.track('BuyNowClick', { product_id: p.id }); if (addNow()) location.href = 'v2-checkout.html'; }; $('#buy').onclick = buy; $('#buy2').onclick = buy;
    $('#shr').onclick = () => { const u = location.href; if (navigator.share) navigator.share({ title: name, url: u }); else { navigator.clipboard.writeText(u); msg($('#pm'), t('msgSent'), 'ok'); } };
    onCol(); refresh();
    // review form
    if (TZ.db) { const { data } = await TZ.db.auth.getSession(); const u = data.session && data.session.user;
      $('#rf').innerHTML = u ? `<div class="box f" style="max-width:480px"><b>${t('writeReview')}</b><select id="rr">${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${'★'.repeat(n)}</option>`).join('')}</select><textarea id="rb"></textarea><button class="btn sm" id="rs">${t('send')}</button><small class="mut">${t('reviewNote')}</small><div id="rm"></div></div>` : `<p><a href="v2-account.html?next=${encodeURIComponent(location.pathname.split('/').pop() + location.search)}">${t('needLogin')}</a></p>`;
      if (u) $('#rs').onclick = async () => { const { error } = await TZ.db.from('reviews').insert({ product_id: p.id, user_id: u.id, author_name: (u.user_metadata && u.user_metadata.full_name) || u.email.split('@')[0], rating: +$('#rr').value, body: $('#rb').value.trim(), status: 'pending' }); msg($('#rm'), error ? (error.code === '23505' ? (TZ.lang === 'ar' ? 'قيمت المنتج ده قبل كده' : 'You already reviewed this') : t('err')) : t('reviewNote'), error ? 'err' : 'ok'); };
    }
    TZ.reveal();
  }
  PAGES.product = () => product(false);
  PAGES.landing = () => product(true);

  /* ---------- CART ---------- */
  PAGES.cart = async () => {
    const c = TZ.cart.get(); seo(t('cart'), '');
    if (!c.length) { $('#app').innerHTML = `<div class="wrap c sec"><h1>${t('cart')}</h1><p class="mut">${t('empty')}</p><a class="btn" href="v2-shop.html">${t('shop')}</a></div>`; return; }
    const sub = c.reduce((a, b) => a + b.price * b.qty, 0);
    $('#app').innerHTML = `<div class="wrap sec"><h1>${t('cart')}</h1><div class="two"><div class="box"><table class="tbl">${c.map((x, i) => `<tr><td style="width:70px"><img src="${esc(x.image)}" style="width:60px;height:75px;object-fit:cover;border-radius:8px"></td><td><a href="v2-product.html?p=${esc(x.slug)}"><b>${esc(TZ.L(x, 'name'))}</b></a><br><small class="mut">${esc(x.color)} / ${esc(x.size)}</small></td><td><span class="qty"><button data-m="${i}">−</button><span>${x.qty}</span><button data-p="${i}">+</button></span></td><td>${TZ.money(x.price * x.qty)}</td><td><button class="ic" data-d="${i}">✕</button></td></tr>`).join('')}</table></div><div class="box"><div class="pr"><span>${t('subtotal')}</span><b>${TZ.money(sub)}</b></div><p class="mut">${TZ.lang === 'ar' ? 'الشحن والخصم بيتحسبوا في صفحة إتمام الطلب' : 'Shipping and discounts are calculated at checkout'}</p><a class="btn block" href="v2-checkout.html">${t('checkout')}</a></div></div></div>`;
    const upd = (f) => { const n = TZ.cart.get(); f(n); TZ.cart.set(n.filter((x) => x.qty > 0)); PAGES.cart(); };
    TZ.$$('[data-m]').forEach((b) => (b.onclick = () => upd((n) => n[b.dataset.m].qty--)));
    TZ.$$('[data-p]').forEach((b) => (b.onclick = () => upd((n) => { const x = n[b.dataset.p]; x.qty = Math.min(x.qty + 1, x.max || 99); })));
    TZ.$$('[data-d]').forEach((b) => (b.onclick = () => upd((n) => (n[b.dataset.d].qty = 0))));
  };

  /* ---------- CHECKOUT ---------- */
  PAGES.checkout = async () => {
    const c = TZ.cart.get(); seo(t('checkout'), '');
    if (!c.length) { location.replace('v2-cart.html'); return; }
    TZ.track('InitiateCheckout', { value: c.reduce((a, b) => a + b.price * b.qty, 0), fb: { num_items: TZ.cart.count(), currency: 'EGP' } });
    let govs = TZ.govs.map((g) => ({ governorate: g })), prof = {};
    if (TZ.db) {
      const r = await TZ.db.from('shipping_rates').select('governorate,price,eta_text').eq('active', true).order('governorate'); govs = r.data || [];
      const { data } = await TZ.db.auth.getSession(); if (data.session) { const p = await TZ.db.from('profiles').select('*').eq('id', data.session.user.id).maybeSingle(); prof = p.data || {}; }
    }
    $('#app').innerHTML = `<div class="wrap sec"><h1>${t('checkout')}</h1><div class="two"><form class="box f" id="cf"><label>${t('name')}<input name="name" required value="${esc(prof.full_name || '')}"></label><label>${t('phone')}<input name="phone" required inputmode="tel" value="${esc(prof.phone || '')}"></label><label>${t('phone2')}<input name="phone2" inputmode="tel"></label><label style="position:absolute;left:-9999px;top:-9999px;height:0;overflow:hidden" aria-hidden="true">Website<input name="website" type="text" tabindex="-1" autocomplete="off"></label><div class="r2"><label>${t('gov')}<select name="gov" required><option value="">${t('choose')}</option>${govs.map((g) => `<option>${esc(g.governorate)}</option>`).join('')}</select></label><label>${t('city')}<input name="city"></label></div><label>${t('address')}<textarea name="address" required></textarea></label><label>${t('notes')}<textarea name="notes"></textarea></label><label>${t('payment')}<select disabled><option>${t('cod')}</option></select></label><div id="cm"></div><button class="btn block" id="po">${t('placeOrder')}</button></form><div class="box" id="sum"></div></div></div>`;
    const f = $('#cf'); let quote = null, coupon = ''; const t0 = Date.now();
    const items = () => TZ.cart.get().map((x) => ({ variant_id: x.variant_id, qty: x.qty }));
    const eta = () => { const g = govs.find((x) => x.governorate === f.gov.value); return g && g.eta_text ? `<p class="mut">${esc(g.eta_text)}</p>` : ''; };
    async function recalc() {
      const s = $('#sum'), cart = TZ.cart.get();
      const lines = cart.map((x) => `<div class="pr" style="justify-content:space-between"><span>${esc(TZ.L(x, 'name'))} <small class="mut">${esc(x.color)}/${esc(x.size)} ×${x.qty}</small></span><span>${TZ.money(x.price * x.qty)}</span></div>`).join('');
      let rows = '', warn = '';
      if (TZ.db && f.gov.value) { const { data, error } = await TZ.db.rpc('quote_order', { p: { items: items(), governorate: f.gov.value, coupon, phone: f.phone.value } }); if (error) { warn = `<div class="msg err">${esc(errText(error))}</div>`; quote = null; } else quote = data; }
      if (quote) rows = `<hr><div class="pr" style="justify-content:space-between"><span>${t('subtotal')}</span><span>${TZ.money(quote.subtotal)}</span></div>${+quote.discount ? `<div class="pr" style="justify-content:space-between"><span>${t('discount')}${quote.coupon ? ' (' + esc(quote.coupon) + ')' : ''}</span><span>-${TZ.money(quote.discount)}</span></div>` : ''}<div class="pr" style="justify-content:space-between"><span>${t('shippingFee')}</span><span>${+quote.shipping ? TZ.money(quote.shipping) : t('free')}</span></div><div class="pr" style="justify-content:space-between;font-size:20px"><b>${t('total')}</b><b>${TZ.money(quote.total)}</b></div>`;
      else rows = `<hr><div class="pr" style="justify-content:space-between"><span>${t('subtotal')}</span><span>${TZ.money(cart.reduce((a, b) => a + b.price * b.qty, 0))}</span></div><p class="mut">${f.gov.value ? '' : (TZ.lang === 'ar' ? 'اختار المحافظة لحساب الشحن' : 'Choose governorate to calculate shipping')}</p>`;
      s.innerHTML = lines + rows + warn + eta() + `<div class="f mt"><label>${t('coupon')}<span style="display:flex;gap:6px"><input id="cc" value="${esc(coupon)}" style="flex:1"><button type="button" class="btn sm o" id="ca">${t('apply')}</button></span></label></div>`;
      $('#ca').onclick = () => { coupon = $('#cc').value.trim(); recalc(); };
    }
    f.gov.onchange = recalc; f.phone.onchange = recalc; recalc();
    let key = localStorage.getItem('tz_idem'); if (!key) { key = crypto.randomUUID(); localStorage.setItem('tz_idem', key); }
    f.onsubmit = async (e) => {
      e.preventDefault(); const m = $('#cm'); if (TZ.demo) return msg(m, t('demo'), 'err');
      $('#po').disabled = true; msg(m, t('loading'));
      const { data, error } = await TZ.db.rpc('place_order', { p: { items: items(), name: f.name.value, phone: f.phone.value, phone2: f.phone2.value, governorate: f.gov.value, city: f.city.value, address: f.address.value, notes: f.notes.value, coupon, idempotency_key: key, utm: TZ.utm(), website: f.website.value, t0 } });
      if (error) { $('#po').disabled = false; return msg(m, errText(error), 'err'); }
      localStorage.removeItem('tz_idem'); TZ.cart.clear();
      if (data.order_no) TZ.track('Purchase', { value: +data.total, fb: { value: +data.total, currency: 'EGP' } });
      $('#app').innerHTML = data.order_no ? `<div class="wrap c sec"><h1>✓ ${t('orderDone')}</h1><h2>${t('orderNo')}: ${data.order_no}</h2><p>${t('willContact')}</p><p><a class="btn" href="v2-track.html?o=${data.order_no}">${t('track')}</a> <a class="btn o" href="v2-shop.html">${t('shop')}</a></p></div>` : `<div class="wrap c sec"><h1>✓ ${t('orderDone')}</h1><p>${t('willContact')}</p><p><a class="btn" href="v2-shop.html">${t('shop')}</a></p></div>`;
    };
  };

  /* ---------- TRACK (guest) ---------- */
  PAGES.track = async () => {
    seo(t('track'), '');
    $('#app').innerHTML = `<div class="wrap sec" style="max-width:560px"><h1>${t('track')}</h1><p class="mut">${t('trackHint')}</p><form class="box f" id="tf"><input name="o" required placeholder="${t('orderNo')}" value="${esc(TZ.qs('o') || '')}"><input name="p" required placeholder="${t('phone')}"><button class="btn">${t('tapTrack')}</button></form><div id="tr" class="mt"></div></div>`;
    $('#tf').onsubmit = async (e) => { e.preventDefault(); const r = $('#tr'); if (TZ.demo) return msg(r, t('demo'), 'err'); const { data } = await TZ.db.rpc('track_order', { p_no: +e.target.o.value, p_phone: e.target.p.value }); r.innerHTML = data ? `<div class="box"><b>#${data.order_no}</b> <span class="pill st-${data.status}">${t('status_' + data.status)}</span>${tracker(data.status)}<b>${TZ.money(data.total)}</b></div>` : `<div class="msg err">${t('notFound')}</div>`; };
  };

  /* ---------- ACCOUNT ---------- */
  PAGES.account = async () => {
    seo(t('account'), ''); const app = $('#app');
    if (TZ.demo) { app.innerHTML = `<div class="wrap sec"><div class="msg">${t('demo')}</div></div>`; return; }
    const { data } = await TZ.db.auth.getSession(); const u = data.session && data.session.user;
    if (!u) {
      let mode = 'login';
      const draw = () => { app.innerHTML = `<div class="wrap sec" style="max-width:440px"><h1>${t(mode)}</h1><form class="box f" id="af">${mode === 'signup' ? `<input name="n" required placeholder="${t('name')}"><input name="ph" required placeholder="${t('phone')}">` : ''}<input name="e" type="email" required placeholder="${t('email')}"><input name="p" type="password" minlength="6" required placeholder="${t('password')}"><div id="am"></div><button class="btn">${t(mode)}</button></form><p class="c"><a href="#" id="sw">${t(mode === 'login' ? 'signup' : 'login')}</a></p></div>`;
        $('#sw').onclick = (e) => { e.preventDefault(); mode = mode === 'login' ? 'signup' : 'login'; draw(); };
        $('#af').onsubmit = async (e) => { e.preventDefault(); const f = e.target; const r = mode === 'login' ? await TZ.db.auth.signInWithPassword({ email: f.e.value, password: f.p.value }) : await TZ.db.auth.signUp({ email: f.e.value, password: f.p.value, options: { data: { full_name: f.n.value, phone: f.ph.value } } }); if (r.error) return msg($('#am'), r.error.message, 'err'); if (mode === 'signup' && !r.data.session) return msg($('#am'), TZ.lang === 'ar' ? 'تم إنشاء الحساب. افتح الإيميل وأكد الحساب ثم سجل دخول.' : 'Account created. Confirm your email, then log in.', 'ok'); location.href = TZ.qs('next') || 'v2-account.html'; }; };
      draw(); return;
    }
    const tab = TZ.qs('t') || 'orders';
    const tabs = ['orders', 'addresses', 'profile'].map((k) => `<a class="btn sm ${tab === k ? '' : 'o'}" href="v2-account.html?t=${k}">${t(k === 'orders' ? 'myOrders' : k)}</a>`).join(' ');
    app.innerHTML = `<div class="wrap sec"><h1>${t('account')}</h1><p>${tabs} <a class="btn sm o" href="v2-wishlist.html">${t('wishlist')}</a> <button class="btn sm o" id="lo">${t('logout')}</button></p><div id="ac"></div></div>`;
    $('#lo').onclick = async () => { await TZ.db.auth.signOut(); location.href = 'v2-index.html'; };
    const ac = $('#ac');
    if (tab === 'orders') {
      const { data: os } = await TZ.db.from('orders').select('*, order_items(*)').eq('user_id', u.id).order('created_at', { ascending: false });
      ac.innerHTML = (os || []).length ? os.map((o) => `<div class="box" style="margin-bottom:12px"><b>#${o.order_no}</b> <span class="pill st-${o.status}">${t('status_' + o.status)}</span> <span class="mut">${new Date(o.created_at).toLocaleDateString(TZ.lang === 'ar' ? 'ar-EG' : 'en-GB')}</span>${tracker(o.status)}<small>${o.order_items.map((i) => esc(i.name) + ' ' + esc(i.color) + '/' + esc(i.size) + ' ×' + i.qty).join(' · ')}</small><p><b>${TZ.money(o.total)}</b></p></div>`).join('') : `<p class="mut">${t('ordersEmpty')}</p>`;
    } else if (tab === 'addresses') {
      const { data: ad } = await TZ.db.from('addresses').select('*').eq('user_id', u.id);
      ac.innerHTML = (ad || []).map((a) => `<div class="box" style="margin-bottom:8px">${esc(a.label || '')} ${esc(a.governorate)} - ${esc(a.city || '')} - ${esc(a.address)} <button class="btn sm o" data-da="${a.id}">${t('delete')}</button></div>`).join('') + `<form class="box f" id="nf" style="max-width:480px"><select name="g" required>${TZ.govs.map((g) => `<option>${g}</option>`).join('')}</select><input name="c" placeholder="${t('city')}"><input name="a" required placeholder="${t('address')}"><input name="l" placeholder="Label"><input name="p" placeholder="${t('phone')}"><button class="btn sm">${t('save')}</button></form>`;
      TZ.$$('[data-da]').forEach((b) => (b.onclick = async () => { await TZ.db.from('addresses').delete().eq('id', b.dataset.da); PAGES.account(); }));
      $('#nf').onsubmit = async (e) => { e.preventDefault(); const f = e.target; await TZ.db.from('addresses').insert({ user_id: u.id, governorate: f.g.value, city: f.c.value, address: f.a.value, label: f.l.value, phone: f.p.value }); PAGES.account(); };
    } else {
      const { data: p } = await TZ.db.from('profiles').select('*').eq('id', u.id).maybeSingle();
      ac.innerHTML = `<form class="box f" id="pf" style="max-width:480px"><label>${t('email')}<input disabled value="${esc(u.email)}"></label><label>${t('name')}<input name="n" value="${esc((p && p.full_name) || '')}"></label><label>${t('phone')}<input name="p" value="${esc((p && p.phone) || '')}"></label><div id="pm"></div><button class="btn sm">${t('save')}</button></form>`;
      $('#pf').onsubmit = async (e) => { e.preventDefault(); const f = e.target; const { error } = await TZ.db.from('profiles').upsert({ id: u.id, full_name: f.n.value, phone: f.p.value }); msg($('#pm'), error ? t('err') : t('msgSent'), error ? 'err' : 'ok'); };
    }
  };

  /* ---------- WISHLIST ---------- */
  PAGES.wishlist = async () => {
    seo(t('wishlist'), '');
    if (TZ.db) { const { data } = await TZ.db.auth.getSession(); if (data.session) { const r = await TZ.db.from('favourites').select('product_id').eq('user_id', data.session.user.id); const merged = [...new Set([...(r.data || []).map((x) => x.product_id), ...TZ.favs()])]; localStorage.setItem('tz_favs', JSON.stringify(merged)); TZ.badges(); } }
    const ids = TZ.favs(); const rows = (await TZ.products({})).filter((p) => ids.includes(p.id));
    $('#app').innerHTML = `<div class="wrap sec"><h1>${t('wishlist')}</h1>${rows.length ? `<div class="grid">${rows.map(TZ.card).join('')}</div>` : `<p class="mut">${t('fav_empty')}</p>`}</div>`; TZ.reveal();
  };

  /* ---------- CONTACT + CONTENT PAGES ---------- */
  PAGES.contact = async () => {
    const s = (await TZ.settings()).store; seo(t('contact'), '');
    $('#app').innerHTML = `<div class="pages"><h1>${t('contact')}</h1><div class="box f">${TZ.soc(s, 'big')}<p class="mut">${esc(t('contactNote'))}</p></div></div>`;
  };
  const CONTENT = {
    about: { ar: ['من نحن', 'TOP ZERO براند ملابس مصري متخصص في الستريت وير. شعارنا "من أجل راحتك": قطع مريحة بتصميم عصري.', 'بنبيع في مصر حالياً، وبنخطط للتوسع في اكسسوارات وشحن دولي لاحقاً.'], en: ['About us', 'TOP ZERO is an Egyptian streetwear brand. Our motto is "For Your Comfort": comfortable pieces with a modern design.', 'We sell in Egypt today and plan to expand into accessories and international shipping later.'] },
    privacy: { ar: ['سياسة الخصوصية', 'بنجمع البيانات اللازمة لتنفيذ طلبك فقط: الاسم، رقم الموبايل، العنوان، وتفاصيل الطلب. بنحفظها في قاعدة بيانات آمنة ولا نبيعها لأي طرف.', 'ملفات تعريف الارتباط الاختيارية (قياس الإعلانات وإحصاءات الزيارات) لا تعمل إلا بعد موافقتك، وتقدر ترفضها من نافذة الموافقة.', 'تقدر تطلب تعديل أو حذف بياناتك بالتواصل معنا على البريد أو واتساب.'], en: ['Privacy Policy', 'We collect only what is needed to fulfil your order: name, phone number, address and order details. Data is stored in a secured database and is never sold.', 'Optional cookies (ad measurement and visit statistics) run only after you consent, and you can reject them in the consent banner.', 'You can ask us to correct or delete your data by contacting us by email or WhatsApp.'] },
    terms: { ar: ['الشروط والأحكام', 'بإتمام الطلب أنت بتوافق على الشروط دي. الأسعار بالجنيه المصري والدفع عند الاستلام.', 'ممكن نتواصل معاك لتأكيد الطلب قبل الشحن، ومن حقنا إلغاء أي طلب تعذر تأكيده أو تعذر توفره.', 'طلبات الاسترجاع والتبديل بتتم عن طريق خدمة العملاء.'], en: ['Terms & Conditions', 'By placing an order you accept these terms. Prices are in Egyptian pounds and payment is cash on delivery.', 'We may contact you to confirm the order before shipping, and may cancel an order that cannot be confirmed or fulfilled.', 'Returns and exchanges are handled through customer service.'] },
    shipping: { ar: ['سياسة الشحن', 'بنشحن داخل مصر. تكلفة الشحن بتختلف حسب المحافظة وبتظهر لك بوضوح في صفحة إتمام الطلب قبل التأكيد.', 'تكلفة الشحن وقت الطلب هي اللي بتتسجل في طلبك ولا تتغير بعدها.', 'الدفع عند الاستلام.'], en: ['Shipping Policy', 'We ship within Egypt. The shipping cost depends on the governorate and is shown clearly at checkout before you confirm.', 'The shipping cost at the time of the order is the one saved in your order and does not change afterwards.', 'Payment is cash on delivery.'] },
    faq: { ar: ['الأسئلة الشائعة', 'ازاي أطلب؟|اختار المنتج واللون والمقاس، أضفه للسلة، وكمل بياناتك في صفحة إتمام الطلب.', 'طرق الدفع؟|الدفع عند الاستلام.', 'ازاي أتابع طلبي؟|من صفحة "تتبع طلب" بإدخال رقم الطلب ورقم الموبايل، أو من حسابك.', 'ازاي أرجع منتج؟|تواصل مع خدمة العملاء على واتساب أو انستجرام أو فيسبوك.'], en: ['FAQ', 'How do I order?|Pick a product, colour and size, add to cart, then fill in your details at checkout.', 'Payment methods?|Cash on delivery.', 'How do I track my order?|Use the "Track an order" page with your order number and phone, or your account.', 'How do I return an item?|Contact customer service on WhatsApp, Instagram or Facebook.'] }
  };
  Object.keys(CONTENT).forEach((k) => (PAGES[k] = async () => { const ps = (await TZ.settings()).pages || {}, ov = ps[k] || {}, L = TZ.lang, c = (ov['body_' + L] && String(ov['body_' + L]).trim()) ? [ov['title_' + L] || CONTENT[k][L][0]].concat(String(ov['body_' + L]).split(/\n+/).map((x) => x.trim()).filter(Boolean)) : CONTENT[k][L]; seo(c[0], c[1].split('|')[0]); $('#app').innerHTML = `<div class="pages"><h1>${c[0]}</h1>${c.slice(1).map((x) => (k === 'faq' ? `<details><summary>${esc(x.split('|')[0])}</summary><p>${esc(x.split('|')[1])}</p></details>` : `<p>${esc(x)}</p>`)).join('')}</div>`; }));

  if (PAGES[page]) TZ.boot(PAGES[page]); else TZ.boot(async () => {});
})();
