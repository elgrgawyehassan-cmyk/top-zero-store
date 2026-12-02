/* TOP ZERO storefront core: i18n, data layer, cart, layout, cookie consent, pixel, chat widget */
(function () {
  const C = window.TZ_CONFIG || {};
  const TZ = (window.TZ = {});
  const LS = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const SS = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  TZ.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  TZ.qs = (k) => new URLSearchParams(location.search).get(k);
  TZ.$ = (s, r) => (r || document).querySelector(s);
  TZ.$$ = (s, r) => [...(r || document).querySelectorAll(s)];
  TZ.db = window.supabase && C.SUPABASE_URL && C.SUPABASE_ANON_KEY ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY) : null;
  TZ.demo = !TZ.db;

  /* ---------- i18n ---------- */
  const D = {
    ar: { home: 'الرئيسية', shop: 'المتجر', about: 'من نحن', contact: 'تواصل معنا', faq: 'الأسئلة الشائعة', privacy: 'سياسة الخصوصية', terms: 'الشروط والأحكام', shipping: 'سياسة الشحن', search: 'ابحث عن منتج', account: 'حسابي', wishlist: 'المفضلة', cart: 'السلة', all: 'كل المنتجات', sort: 'ترتيب', newest: 'الأحدث', priceAsc: 'السعر: الأقل', priceDesc: 'السعر: الأعلى', best: 'الأكثر مبيعاً', cats: 'التصنيفات', latest: 'أحدث المنتجات', bestSellers: 'الأكثر مبيعاً', featured: 'منتجات مميزة', offers: 'العروض والخصومات', viewAll: 'عرض الكل', addCart: 'أضف للسلة', buyNow: 'اشتري الآن', color: 'اللون', size: 'المقاس', qty: 'الكمية', inStock: 'متوفر', outStock: 'نفد المخزون', onlyLeft: 'متبقي {n} فقط', pickOpts: 'اختار اللون والمقاس', added: 'تمت الإضافة للسلة', empty: 'السلة فاضية', subtotal: 'إجمالي المنتجات', discount: 'الخصم', shippingFee: 'الشحن', total: 'الإجمالي', coupon: 'كود الخصم', apply: 'تطبيق', checkout: 'إتمام الطلب', name: 'الاسم', phone: 'رقم الموبايل', phone2: 'رقم موبايل تاني (اختياري)', gov: 'المحافظة', city: 'المدينة / المنطقة', address: 'العنوان بالتفصيل', notes: 'ملاحظات للتوصيل (اختياري)', payment: 'طريقة الدفع', cod: 'الدفع عند الاستلام', placeOrder: 'تأكيد الطلب', orderDone: 'تم استلام طلبك بنجاح', orderNo: 'رقم الطلب', willContact: 'هنتواصل معاك لتأكيد الطلب.', related: 'منتجات مشابهة', reviews: 'التقييمات', noReviews: 'لا توجد تقييمات بعد', writeReview: 'اكتب تقييمك', reviewNote: 'التقييم يظهر بعد موافقة الإدارة', send: 'إرسال', login: 'تسجيل الدخول', signup: 'إنشاء حساب', logout: 'خروج', email: 'البريد الإلكتروني', password: 'كلمة المرور', myOrders: 'طلباتي', addresses: 'عناويني', profile: 'بياناتي', save: 'حفظ', delete: 'حذف', status_pending: 'في انتظار التأكيد', status_confirmed: 'تم التأكيد', status_processing: 'قيد التجهيز', status_shipped: 'تم الشحن', status_delivered: 'تم التسليم', status_cancelled: 'ملغي', status_returned: 'مرتجع', track: 'تتبع طلب', trackHint: 'ادخل رقم الطلب ورقم الموبايل', notFound: 'مفيش طلب بالبيانات دي', demo: 'وضع تجريبي: المتجر مش متوصل بقاعدة البيانات لسه (راجع SETUP.md). البيانات المعروضة أمثلة فقط.', needLogin: 'سجل دخول الأول', noProducts: 'مفيش منتجات', cookieTxt: 'بنستخدم ملفات تعريف الارتباط لتحسين التجربة وقياس الإعلانات. تقدر ترفض الاختياري.', accept: 'موافق', reject: 'رفض الاختياري', followUs: 'تابعنا', chatTitle: 'مساعد TOP ZERO', chatHi: 'أهلاً! اسألني عن المنتجات أو الطلبات.', chatPh: 'اكتب رسالتك...', chatOff: 'الشات مش متاح قبل ربط المتجر بقاعدة البيانات.', rights: 'جميع الحقوق محفوظة', loading: 'جاري التحميل...', err: 'حصل خطأ، حاول تاني', soon: 'قريباً', addFav: 'أضف للمفضلة', cur: 'ج.م', pcs: 'قطعة', free: 'مجاني', shipUnavail: 'الشحن لهذه المحافظة غير متاح حالياً', fromPrice: 'يبدأ من', share: 'مشاركة', msgSent: 'تم الإرسال', ordersEmpty: 'مفيش طلبات لسه', fav_empty: 'المفضلة فاضية', features: 'المميزات', choose: 'اختار', cities: 'المدينة', tapTrack: 'تتبع' },
    en: { home: 'Home', shop: 'Shop', about: 'About', contact: 'Contact', faq: 'FAQ', privacy: 'Privacy Policy', terms: 'Terms & Conditions', shipping: 'Shipping Policy', search: 'Search products', account: 'Account', wishlist: 'Wishlist', cart: 'Cart', all: 'All products', sort: 'Sort', newest: 'Newest', priceAsc: 'Price: low to high', priceDesc: 'Price: high to low', best: 'Best sellers', cats: 'Categories', latest: 'New arrivals', bestSellers: 'Best sellers', featured: 'Featured', offers: 'Offers & deals', viewAll: 'View all', addCart: 'Add to cart', buyNow: 'Buy now', color: 'Color', size: 'Size', qty: 'Quantity', inStock: 'In stock', outStock: 'Out of stock', onlyLeft: 'Only {n} left', pickOpts: 'Choose color and size', added: 'Added to cart', empty: 'Your cart is empty', subtotal: 'Subtotal', discount: 'Discount', shippingFee: 'Shipping', total: 'Total', coupon: 'Coupon code', apply: 'Apply', checkout: 'Checkout', name: 'Full name', phone: 'Mobile number', phone2: 'Second mobile number (optional)', gov: 'Governorate', city: 'City / area', address: 'Detailed address', notes: 'Delivery notes (optional)', payment: 'Payment method', cod: 'Cash on delivery', placeOrder: 'Place order', orderDone: 'Your order was received', orderNo: 'Order number', willContact: 'We will contact you to confirm your order.', related: 'You may also like', reviews: 'Reviews', noReviews: 'No reviews yet', writeReview: 'Write a review', reviewNote: 'Reviews appear after admin approval', send: 'Send', login: 'Log in', signup: 'Sign up', logout: 'Log out', email: 'Email', password: 'Password', myOrders: 'My orders', addresses: 'My addresses', profile: 'Profile', save: 'Save', delete: 'Delete', status_pending: 'Pending', status_confirmed: 'Confirmed', status_processing: 'Processing', status_shipped: 'Shipped', status_delivered: 'Delivered', status_cancelled: 'Cancelled', status_returned: 'Returned', track: 'Track an order', trackHint: 'Enter order number and mobile', notFound: 'No order matches these details', demo: 'Demo mode: the store is not connected to a database yet (see SETUP.md). Data shown is sample only.', needLogin: 'Please log in first', noProducts: 'No products', cookieTxt: 'We use cookies to improve your experience and measure ads. You can reject the optional ones.', accept: 'Accept', reject: 'Reject optional', followUs: 'Follow us', chatTitle: 'TOP ZERO assistant', chatHi: 'Hi! Ask me about products or orders.', chatPh: 'Type your message...', chatOff: 'Chat is unavailable until the store is connected to its database.', rights: 'All rights reserved', loading: 'Loading...', err: 'Something went wrong, try again', soon: 'Soon', addFav: 'Add to wishlist', cur: 'EGP', pcs: 'pcs', free: 'Free', shipUnavail: 'Shipping to this governorate is not available right now', fromPrice: 'From', share: 'Share', msgSent: 'Sent', ordersEmpty: 'No orders yet', fav_empty: 'Wishlist is empty', features: 'Features', choose: 'Choose', cities: 'City', tapTrack: 'Track' }
  };
  TZ.lang = LS('tz_lang', 'ar');
  TZ.texts = {};
  TZ.t = (k, v) => { let s = (TZ.texts[k] && TZ.texts[k][TZ.lang]) || (D[TZ.lang] && D[TZ.lang][k]) || D.en[k] || k; if (v) for (const x in v) s = s.replace('{' + x + '}', v[x]); return s; };
  TZ.L = (o, f) => (o ? (TZ.lang === 'ar' ? o[f + '_ar'] || o[f + '_en'] : o[f + '_en'] || o[f + '_ar']) : '');
  TZ.money = (n) => Number(n || 0).toLocaleString(TZ.lang === 'ar' ? 'ar-EG' : 'en-US', { maximumFractionDigits: 2 }) + ' ' + TZ.t('cur');
  const langHooks = [];
  TZ.onLang = (fn) => langHooks.push(fn);
  TZ.setLang = (l) => { TZ.lang = l; SS('tz_lang', l); applyDir(); TZ.layout(); langHooks.forEach((f) => f()); };
  function applyDir() { document.documentElement.lang = TZ.lang; document.documentElement.dir = TZ.lang === 'ar' ? 'rtl' : 'ltr'; TZ.$$('[data-i18n]').forEach((e) => (e.textContent = TZ.t(e.dataset.i18n))); TZ.$$('[data-i18n-ph]').forEach((e) => (e.placeholder = TZ.t(e.dataset.i18nPh))); }
  TZ.applyDir = applyDir;

  /* ---------- demo data (only used while Supabase is not configured; read-only) ---------- */
  const svg = (t, c) => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='600' height='750'><rect width='600' height='750' fill='${c}'/><text x='50%' y='50%' fill='#fff' font-size='44' font-family='sans-serif' text-anchor='middle'>${t}</text></svg>`);
  const DEMO = {
    categories: [
      { id: 'c1', parent_id: null, slug: 'men', name_ar: 'رجالي', name_en: 'Men' }, { id: 'c2', parent_id: null, slug: 'women', name_ar: 'حريمي', name_en: 'Women' }, { id: 'c3', parent_id: null, slug: 'kids', name_ar: 'أطفال', name_en: 'Kids' },
      { id: 'c4', parent_id: 'c1', slug: 'pants', name_ar: 'بناطيل', name_en: 'Pants' }, { id: 'c5', parent_id: 'c1', slug: 't-shirts', name_ar: 'تيشيرتات', name_en: 'T-Shirts' }, { id: 'c6', parent_id: null, slug: 'accessories', name_ar: 'اكسسوارات', name_en: 'Accessories' }
    ],
    products: [1, 2, 3, 4, 5, 6].map((i) => ({ id: 'p' + i, slug: 'demo-' + i, sku: 'DEMO-' + i, name_ar: 'منتج تجريبي ' + i, name_en: 'Demo product ' + i, desc_ar: 'وصف تجريبي', desc_en: 'Sample description', features_ar: 'قطن 100%\nمريح', features_en: '100% cotton\nComfortable', category_id: i % 2 ? 'c5' : 'c4', price: 300 + i * 50, old_price: i % 3 === 0 ? 600 : null, status: 'active', badges: i === 1 ? ['new'] : i === 3 ? ['sale'] : [], featured: i < 3, sold_count: 10 - i, created_at: new Date(Date.now() - i * 864e5).toISOString(), product_images: [{ url: svg('TOP ZERO ' + i, i % 2 ? '#111' : '#444'), is_main: true, sort: 0 }], product_variants: [{ id: 'v' + i + 'a', color: 'Black', size: 'M' }, { id: 'v' + i + 'b', color: 'Black', size: 'L' }], categories: null }))
  };
  const DEMO_SET = { store: { name_ar: 'توب زيرو', name_en: 'TOP ZERO', tagline_ar: 'من أجل راحتك', tagline_en: 'For Your Comfort', email: 'topzerostore@gmail.com', whatsapp: '201031647284', facebook: 'https://www.facebook.com/share/1Kqpcyc4X4/', instagram: 'https://www.instagram.com/topzero.0000' }, home: { hero: { title_ar: 'من أجل راحتك', title_en: 'For Your Comfort', sub_ar: 'ستريت وير مصري بتصميم مريح', sub_en: 'Egyptian streetwear made for comfort', btn_ar: 'تسوق الآن', btn_en: 'Shop now', link: 'v2-shop.html', image: '' }, sections: ['categories', 'new', 'best', 'featured', 'sale', 'about', 'social'].map((id) => ({ id, on: true })), about_ar: 'TOP ZERO براند ملابس مصري ستريت وير.', about_en: 'TOP ZERO is an Egyptian streetwear brand.' }, meta: {}, automation: {}, whatsapp: {} };

  /* ---------- data layer ---------- */
  let _set, _cats;
  TZ.settings = async () => {
    if (_set) return _set;
    if (TZ.demo) return (_set = DEMO_SET);
    const { data } = await TZ.db.from('settings').select('key,value');
    _set = Object.assign({}, DEMO_SET); (data || []).forEach((r) => (_set[r.key] = r.value)); TZ.settingsCache = _set; return _set;
  };
  TZ.categories = async () => {
    if (_cats) return _cats;
    if (TZ.demo) return (_cats = DEMO.categories);
    const { data } = await TZ.db.from('categories').select('*').eq('active', true).order('sort'); return (_cats = data || []);
  };
  const SEL = '*, product_images(url,is_main,sort,color), product_variants(id,color,size,color_hex,price,old_price)';
  TZ.products = async (o = {}) => {
    let rows;
    if (TZ.demo) rows = DEMO.products.slice();
    else {
      let q = TZ.db.from('products').select(SEL).in('status', ['active', 'out_of_stock']);
      if (o.slug) q = q.eq('slug', o.slug);
      if (o.limit) q = q.limit(o.limit);
      const { data, error } = await q; if (error) throw error; rows = data || [];
    }
    if (o.slug) rows = rows.filter((p) => p.slug === o.slug);
    if (o.cats) rows = rows.filter((p) => o.cats.includes(p.category_id));
    if (o.q) { const s = o.q.toLowerCase(); rows = rows.filter((p) => [p.name_ar, p.name_en, p.sku, p.desc_ar, p.desc_en].join(' ').toLowerCase().includes(s)); }
    if (o.flag === 'featured') rows = rows.filter((p) => p.featured);
    if (o.flag === 'sale') rows = rows.filter((p) => p.old_price && p.old_price > p.price);
    const so = { new: (a, b) => new Date(b.created_at) - new Date(a.created_at), best: (a, b) => b.sold_count - a.sold_count, asc: (a, b) => a.price - b.price, desc: (a, b) => b.price - a.price }[o.sort || 'new'];
    rows.sort(so);
    return rows;
  };
  TZ.availability = async (ids) => {
    if (TZ.demo) return Object.fromEntries(DEMO.products.flatMap((p) => p.product_variants.map((v) => [v.id, 5])));
    if (!ids.length) return {};
    const { data } = await TZ.db.from('variant_availability').select('variant_id,available').in('product_id', ids);
    return Object.fromEntries((data || []).map((r) => [r.variant_id, r.available]));
  };
  TZ.img = (p) => { const all = p.product_images || [], gen = all.filter((i) => !i.color); const im = (gen.length ? gen : all).slice().sort((a, b) => (b.is_main - a.is_main) || (a.sort - b.sort)); return im[0] ? im[0].url : TZ.cfg('LOGO'); };
  TZ.imgs = (p) => { const all = p.product_images || [], gen = all.filter((i) => !i.color); return (gen.length ? gen : all).slice().sort((a, b) => (b.is_main - a.is_main) || (a.sort - b.sort)).map((i) => i.url); };
  TZ.cfg = (k) => C[k];
  const HEXN = { 'أسود': '#111111', 'اسود': '#111111', 'أبيض': '#ffffff', 'ابيض': '#ffffff', 'أحمر': '#dc2626', 'احمر': '#dc2626', 'أزرق': '#2563eb', 'ازرق': '#2563eb', 'أخضر': '#16a34a', 'اخضر': '#16a34a', 'رمادي': '#6b7280', 'بيج': '#d6c3a1', 'بني': '#7c4a2d', 'كحلي': '#1e2a4a', 'أصفر': '#facc15', 'اصفر': '#facc15', 'وردي': '#f472b6', 'بنفسجي': '#7c3aed', 'برتقالي': '#f97316', 'ذهبي': '#d4a017', 'فضي': '#c0c0c0', 'زيتي': '#556b2f', 'سماوي': '#38bdf8', 'عنابي': '#7f1d1d', 'كاكي': '#8a7f55', black: '#111111', white: '#ffffff', red: '#dc2626', blue: '#2563eb', green: '#16a34a', grey: '#6b7280', gray: '#6b7280', beige: '#d6c3a1', brown: '#7c4a2d', navy: '#1e2a4a', yellow: '#facc15', pink: '#f472b6' };
  TZ.colorList = (p) => { const out = []; (p.product_variants || []).forEach((v) => { if (!v.color || v.color === '-') return; let c = out.find((x) => x.name === v.color); if (!c) { c = { name: v.color, hex: null, price: null }; out.push(c); } if (v.color_hex && !c.hex) c.hex = v.color_hex; if (v.old_price !== null && v.old_price !== undefined && (c.old === undefined || c.old === null)) c.old = +v.old_price; const pr = v.price !== null && v.price !== undefined ? +v.price : +p.price; c.price = c.price === null ? pr : Math.min(c.price, pr); });
    out.forEach((c) => { c.hex = c.hex || HEXN[c.name.trim().toLowerCase()] || HEXN[c.name.trim()] || '#999999'; c.imgs = (p.product_images || []).filter((i) => i.color === c.name).sort((a, b) => a.sort - b.sort).map((i) => i.url); }); return out; };
  TZ._cl = {};
  TZ.pct = (p) => (p.old_price && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0);

  /* ---------- favourites (local + synced to account when logged in) ---------- */
  TZ.favs = () => LS('tz_favs', []);
  TZ.toggleFav = async (id) => {
    let f = TZ.favs(); const on = !f.includes(id); f = on ? [...f, id] : f.filter((x) => x !== id); SS('tz_favs', f);
    if (TZ.db) { const { data } = await TZ.db.auth.getSession(); const u = data.session && data.session.user; if (u) { if (on) await TZ.db.from('favourites').upsert({ user_id: u.id, product_id: id }); else await TZ.db.from('favourites').delete().eq('user_id', u.id).eq('product_id', id); } }
    return on;
  };

  /* ---------- product card ---------- */
  TZ.card = (p) => {
    const cl = TZ.colorList(p); TZ._cl[p.id] = { p, cl }; const d = TZ.pct(p), fav = TZ.favs().includes(p.id);
    const bd = (p.badges || []).map((b) => `<i>${{ new: TZ.lang === 'ar' ? 'جديد' : 'New', sale: TZ.lang === 'ar' ? 'خصم' : 'Sale', best_seller: TZ.lang === 'ar' ? 'الأكثر مبيعاً' : 'Best Seller' }[b] || TZ.esc(b)}</i>`).join('');
    return `<a class="card reveal" href="v2-product.html?p=${encodeURIComponent(p.slug)}"><div class="im">${d ? `<span class="disc">-${d}%</span>` : ''}<button class="fav ${fav ? 'on' : ''}" data-fav="${p.id}" aria-label="fav">${fav ? '♥' : '♡'}</button><img loading="lazy" src="${TZ.esc(TZ.img(p))}" alt="${TZ.esc(TZ.L(p, 'name'))}">${TZ.imgs(p)[1] ? `<img class="im2" loading="lazy" src="${TZ.esc(TZ.imgs(p)[1])}" alt="">` : ''}<span class="qk">${TZ.lang === 'ar' ? 'عرض سريع' : 'Quick view'}</span><div class="bdg">${p.status === 'out_of_stock' ? `<i>${TZ.t('outStock')}</i>` : ''}${bd}</div></div><div class="bd"><div class="nm">${TZ.esc(TZ.L(p, 'name'))}</div><div class="pr"><b>${TZ.money(p.price)}</b>${d ? `<s>${TZ.money(p.old_price)}</s>` : ''}</div>${cl.length ? `<div class="sws">${cl.map((c, n) => `<button type="button" class="swc" data-sw="${p.id}|${n}" title="${TZ.esc(c.name)}" aria-label="${TZ.esc(c.name)}" style="--c:${c.hex}"></button>`).join('')}</div>` : ''}</div></a>`;
  };
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-sw]'); if (!b) return; e.preventDefault(); e.stopPropagation(); const [id, n] = b.dataset.sw.split('|'), o = TZ._cl[id]; if (!o) return; const c = o.cl[+n], card = b.closest('.card'); card.querySelectorAll('.swc').forEach((x) => x.classList.toggle('on', x === b)); if (c.imgs[0]) card.querySelector('.im img').src = c.imgs[0]; const pr = card.querySelector('.pr'); const old = c.old !== undefined && c.old !== null ? c.old : o.p.old_price; const d = old && old > c.price ? Math.round((1 - c.price / old) * 100) : 0; pr.innerHTML = `<b>${TZ.money(c.price)}</b>${d ? `<s>${TZ.money(old)}</s>` : ''}`; const im = card.querySelector('.im'); let dg = im.querySelector('.disc'); if (d) { if (!dg) { dg = document.createElement('span'); dg.className = 'disc'; im.prepend(dg); } dg.textContent = '-' + d + '%'; } else if (dg) dg.remove(); });
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-fav]'); if (!b) return; e.preventDefault(); e.stopPropagation();
    const on = await TZ.toggleFav(b.dataset.fav); b.classList.toggle('on', on); b.textContent = on ? '♥' : '♡'; TZ.badges();
  });
  TZ.reveal = () => { const io = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { threshold: 0.08 }); TZ.$$('.reveal:not(.in)').forEach((e) => io.observe(e)); setTimeout(() => TZ.$$('.reveal:not(.in)').forEach((e) => e.getBoundingClientRect().top < innerHeight && e.classList.add('in')), 150); };

  /* ---------- cart ---------- */
  TZ.cart = { get: () => LS('tz_cart', []), set: (c) => { SS('tz_cart', c); TZ.badges(); },
    add(item) { const c = this.get(); const f = c.find((x) => x.variant_id === item.variant_id); if (f) f.qty = Math.min(f.qty + item.qty, item.max || 99); else c.push(item); this.set(c); },
    count() { return this.get().reduce((a, b) => a + b.qty, 0); }, clear() { this.set([]); } };
  TZ.badges = () => { const a = TZ.$('#cartN'), b = TZ.$('#favN'); if (a) { a.textContent = TZ.cart.count(); a.classList.toggle('hide', !TZ.cart.count()); } if (b) { b.textContent = TZ.favs().length; b.classList.toggle('hide', !TZ.favs().length); } };

  /* ---------- analytics + Meta Pixel (only after consent) ---------- */
  TZ.consent = () => LS('tz_consent', null);
  const utm = () => { const u = LS('tz_utm', null); const q = new URLSearchParams(location.search); const n = {}; ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid'].forEach((k) => q.get(k) && (n[k] = q.get(k))); if (Object.keys(n).length) { SS('tz_utm', n); return n; } return u; };
  TZ.utm = utm; utm();
  const sid = () => { let s = localStorage.getItem('tz_sid'); if (!s) { s = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('tz_sid', s); } return s; };
  let pixelReady = false;
  async function loadPixel() {
    const s = await TZ.settings(); const m = s.meta || {};
    if (pixelReady || !m.pixel_enabled || !m.pixel_id) return; pixelReady = true;
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', m.pixel_id); fbq('track', 'PageView');
  }
  TZ.track = async (name, o = {}) => {
    const c = TZ.consent(); if (!c || !c.analytics) return;
    const eid = name + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    if (TZ.db) TZ.db.rpc('track_event', { p_name: name, p_session: sid(), p_product: o.product_id || null, p_value: o.value || null, p_utm: utm() }).then(() => {}, () => {});
    await loadPixel();
    if (window.fbq && name !== 'PageView' && name !== 'BuyNowClick') fbq('track', name, o.fb || {}, { eventID: eid });
    return eid;
  };
  function cookieBar() {
    if (TZ.consent()) { if (TZ.consent().analytics) { loadPixel(); } return; }
    const el = document.createElement('div'); el.className = 'cookie open';
    el.innerHTML = `<div class="wrap"><span>${TZ.t('cookieTxt')}</span><span><button class="btn sm o" id="ckN">${TZ.t('reject')}</button> <button class="btn sm" id="ckY">${TZ.t('accept')}</button></span></div>`;
    document.body.appendChild(el);
    const set = (a) => { SS('tz_consent', { analytics: a, at: Date.now() }); el.remove(); if (a) { TZ.track('PageView'); } };
    TZ.$('#ckY', el).onclick = () => set(true); TZ.$('#ckN', el).onclick = () => set(false);
  }

  /* ---------- theme (colors + font from admin) ---------- */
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

  /* ---------- layout ---------- */
  TZ.layout = async () => {
    const s = await TZ.settings(), st = s.store || {}; TZ.texts = s.texts || {};
    applyTheme(s.theme);
    const logo = st.logo || 'assets/logo.svg';
    { let ic = document.querySelector('link[rel=icon]'); if (ic && st.logo) ic.href = st.logo; }
    document.documentElement.style.setProperty('--logo', `url("${new URL(logo, document.baseURI).href}")`);
    if (!TZ.$('.wm')) { const w = document.createElement('div'); w.className = 'wm'; document.body.prepend(w); }
    const page = document.body.dataset.page, a = (id, k) => `<a href="${id}" class="${page === id.split('.')[0] ? 'on' : ''}">${TZ.t(k)}</a>`;
    const LK = s.links || {}, lbl = (o) => TZ.esc(TZ.lang === 'ar' ? (o.ar || o.en || '') : (o.en || o.ar || ''));
    const navList = Array.isArray(LK.nav) && LK.nav.length ? LK.nav : null;
    const navHtml = navList ? navList.filter((x) => x && x.url).map((x) => `<a href="${TZ.esc(x.url)}" class="${page === x.url.split('.')[0] ? 'on' : ''}">${lbl(x)}</a>`).join('') : a('v2-index.html', 'home') + a('v2-shop.html', 'shop') + a('v2-about.html', 'about') + a('v2-contact.html', 'contact') + a('v2-track.html', 'track');
    const colList = Array.isArray(LK.cols) && LK.cols.length ? LK.cols : null;
    const ftCols = colList ? colList.map((c) => `<div><h4>${lbl(c)}</h4>${(c.items || []).filter((x) => x && x.url).map((x) => `<a href="${TZ.esc(x.url)}">${lbl(x)}</a>`).join('')}</div>`).join('') : `<div><h4>${TZ.t('shop')}</h4><a href="v2-shop.html">${TZ.t('all')}</a><a href="v2-track.html">${TZ.t('track')}</a><a href="v2-account.html">${TZ.t('account')}</a></div><div><h4>${TZ.t('about')}</h4><a href="v2-about.html">${TZ.t('about')}</a><a href="v2-shipping.html">${TZ.t('shipping')}</a><a href="v2-faq.html">${TZ.t('faq')}</a><a href="v2-privacy.html">${TZ.t('privacy')}</a><a href="v2-terms.html">${TZ.t('terms')}</a><a href="v2-contact.html">${TZ.t('contact')}</a></div>`;
    const ann = TZ.lang === 'ar' ? st.announcement_ar : st.announcement_en;
    const top = (TZ.demo ? `<div class="demo">${TZ.t('demo')}</div>` : '') + (ann ? `<div class="topbar">${TZ.esc(ann)}</div>` : '');
    const h = TZ.$('#hdr'); if (h) h.innerHTML = top + `<header class="hd"><div class="wrap row"><button class="ic burger" id="bg"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M3 12h18M3 18h18"/></svg></button><a class="logo" href="v2-index.html"><img src="${logo}" alt="logo"><span>${TZ.esc(TZ.L(st, 'name'))}</span></a><nav class="nav" id="nav">${navHtml}</nav><span class="sp"></span><form class="sbox" action="v2-shop.html"><input name="q" placeholder="${TZ.t('search')}" value="${TZ.esc(TZ.qs('q') || '')}"><button aria-label="search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.5-4.5"/></svg></button></form><button class="ic" id="lg" title="Language">${TZ.lang === 'ar' ? 'EN' : 'ع'}</button><a class="ic" href="v2-wishlist.html" title="${TZ.t('wishlist')}">♡<span class="n hide" id="favN"></span></a><a class="ic" href="v2-account.html" title="${TZ.t('account')}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg></a><a class="ic" href="v2-cart.html" title="${TZ.t('cart')}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l3 12h11l2-8H6"/></svg><span class="n hide" id="cartN"></span></a></div></header>`;
    const f = TZ.$('#ftr'); if (f) f.innerHTML = `<footer class="ft"><div class="wrap"><div class="cols"><div><h4>${TZ.esc(TZ.L(st, 'name'))}</h4><p>${TZ.esc(TZ.L(st, 'tagline'))}</p></div>${ftCols}<div><h4>${TZ.t('followUs')}</h4>${TZ.soc(st, 'col')}</div></div><div class="cp">© ${new Date().getFullYear()} TOP ZERO. ${TZ.t('rights')}</div><div class="cr" dir="ltr">Designed by Eng. Hassan Elgrgawye</div></div></footer>`;
    const lg = TZ.$('#lg'); if (lg) lg.onclick = () => TZ.setLang(TZ.lang === 'ar' ? 'en' : 'ar');
    const bg = TZ.$('#bg'); if (bg) bg.onclick = () => TZ.$('#nav').classList.toggle('open');
    fab(st); TZ.badges(); applyDir();
  };

  /* ---------- floating buttons + AI chat ---------- */
  let chatLoaded = false;
  function fab(st) {
    let el = TZ.$('#fab'); if (!el) { el = document.createElement('div'); el.id = 'fab'; el.className = 'fab'; document.body.appendChild(el); }
    el.innerHTML = `<a class="wa" target="_blank" rel="noopener" href="https://wa.me/${TZ.esc(st.whatsapp || '')}" aria-label="WhatsApp"><svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg></a><button class="ai" id="aiBtn" aria-label="chat"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4"/><circle cx="12" cy="3.500" r="1"/><circle cx="9" cy="14" r="1.200" fill="currentColor"/><circle cx="15" cy="14" r="1.200" fill="currentColor"/><path d="M2 13v3M22 13v3M9.500 17.500h5"/></svg></button>`;
    TZ.$('#aiBtn').onclick = () => { const w = chatBox(); w.classList.toggle('open'); if (w.classList.contains('open')) startChat(); };
  }
  function chatBox() {
    let w = TZ.$('#chat'); if (w) { TZ.$('.h span', w).textContent = TZ.t('chatTitle'); return w; }
    w = document.createElement('div'); w.id = 'chat'; w.className = 'chat';
    w.innerHTML = `<div class="h"><span>${TZ.t('chatTitle')}</span><button class="ic" style="color:#fff;width:28px;height:28px" id="chX"><svg width="14" height="14" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div><div class="b" id="chB"></div><form id="chF"><input id="chI" autocomplete="off" placeholder="${TZ.t('chatPh')}"><button class="btn sm">${TZ.t('send')}</button></form>`;
    document.body.appendChild(w); TZ.$('#chX').onclick = () => w.classList.remove('open');
    TZ.$('#chF').onsubmit = async (e) => {
      e.preventDefault(); const i = TZ.$('#chI'), v = i.value.trim(); if (!v || chBusy) return;
      i.value = ''; push('c', v); chBusy = true; const btn = TZ.$('#chF button'); if (btn) btn.disabled = true; typing(true);
      const got = await chatCall('send', { text: v });
      chBusy = false; if (btn) btn.disabled = false;
      if (got) typing(false); else armWait();
    };
    return w;
  }
  let chBusy = false, waitT = null;
  const push = (r, t) => { const b = TZ.$('#chB'); const d = document.createElement('div'); d.className = 'm ' + (r === 'c' ? 'c' : 'a'); d.textContent = t; b.appendChild(d); b.scrollTop = 1e6; if (r === 'a') { typing(false); if (waitT) { clearTimeout(waitT); waitT = null; } } };
  const TYP = () => (TZ.lang === 'ar' ? 'بيكتب…' : 'Typing…');
  const SLOW = () => (TZ.lang === 'ar' ? 'معلش، الرد متأخر. لو مردتش عليك في دقيقة جرّب تبعت الرسالة تاني أو كلمنا على واتساب.' : 'Sorry, this is taking too long. If I do not reply within a minute, please send it again or message us on WhatsApp.');
  function typing(on) {
    const b = TZ.$('#chB'); if (!b) return; let t = TZ.$('#chT');
    if (!on) { if (t) t.remove(); return; }
    if (t) return;
    t = document.createElement('div'); t.id = 'chT'; t.className = 'm a';
    t.style.cssText = 'display:inline-flex;align-items:center;gap:5px;opacity:.7;font-size:13px';
    t.innerHTML = '<span style="width:6px;height:6px;border-radius:50%;background:currentColor"></span><span style="width:6px;height:6px;border-radius:50%;background:currentColor"></span><span style="width:6px;height:6px;border-radius:50%;background:currentColor"></span><em style="font-style:normal;margin-inline-start:5px">' + TYP() + '</em>';
    b.appendChild(t); b.scrollTop = 1e6;
  }
  function armWait() { typing(true); if (waitT) clearTimeout(waitT); waitT = setTimeout(() => { waitT = null; typing(false); push('a', SLOW()); }, 45000); }
  let chatSess = LS('tz_chat', null), lastId = 0, poll;
  async function chatCall(action, body) {
    if (TZ.demo) { push('a', TZ.t('chatOff')); return false; }
    try {
      const r = await fetch(C.SUPABASE_URL + '/functions/v1/support-chat', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY }, body: JSON.stringify(Object.assign({ action, session: chatSess, lang: TZ.lang }, body)) });
      const j = await r.json(); if (j.session) { chatSess = j.session; SS('tz_chat', chatSess); }
      let got = false;
      (j.messages || []).forEach((m) => { if (m.id > lastId) { lastId = m.id; if (m.role !== 'customer') { push('a', m.content); got = true; } } });
      if (!got && j.error) push('a', SLOW());
      return got;
    } catch (e) { push('a', TZ.t('err')); return false; }
  }
  async function startChat() {
    if (chatLoaded) return; chatLoaded = true; push('a', TZ.t('chatHi'));
    if (TZ.demo) { push('a', TZ.t('chatOff')); return; }
    if (chatSess) await chatCall('poll', {});
    poll = setInterval(() => TZ.$('#chat').classList.contains('open') && chatSess && chatCall('poll', {}), 4000);
  }

  const SOC_P = { facebook: 'M14 8h3V4h-3a4 4 0 0 0-4 4v2H7v4h3v8h4v-8h3l1-4h-4V8z', instagram: null, whatsapp: 'M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.2A9 9 0 1 0 12 3zm4.6 12.3c-.2.5-1.1 1-1.6 1-.4.1-.9.1-1.5-.1-2.600-.9-4.300-3.600-4.400-3.700-.1-.2-1-1.300-1-2.500s.600-1.800.900-2c.2-.2.500-.2.600-.2h.5c.2 0 .4 0 .600.500l.800 1.900c.1.100.1.300 0 .500l-.3.400-.4.400c-.1.100-.2.300-.1.500.3.500.9 1.400 1.900 2 .8.500 1.300.6 1.500.5.200-.1.600-.7.800-.9.200-.2.400-.2.600-.1l1.800.9c.2.100.4.200.4.300.1.200.1.700-.1 1.200z' };
  TZ.soc = (st, cls) => {
    const svg = (inner, fill) => '<svg width="18" height="18" viewBox="0 0 24 24" ' + (fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"') + '>' + inner + '</svg>';
    const I = {
      facebook: svg('<path d="' + SOC_P.facebook + '"/>', true),
      instagram: svg('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.500" cy="6.500" r="1" fill="currentColor"/>'),
      whatsapp: svg('<path d="' + SOC_P.whatsapp + '"/>', true),
      tiktok: svg('<path d="M16 3c.3 2.500 1.800 4 4 4.200v3.300c-1.500 0-2.900-.5-4-1.300v6.300a6 6 0 1 1-6-6c.3 0 .6 0 1 .1v3.400a2.700 2.700 0 1 0 1.700 2.500V3H16z"/>', true),
      youtube: svg('<path d="M22 8.500a3 3 0 0 0-2.100-2.100C18 6 12 6 12 6s-6 0-7.900.4A3 3 0 0 0 2 8.500C1.600 10.300 1.600 12 1.600 12s0 1.700.4 3.500a3 3 0 0 0 2.100 2.100C6 18 12 18 12 18s6 0 7.900-.4a3 3 0 0 0 2.100-2.100c.4-1.800.4-3.500.4-3.500s0-1.700-.4-3.500z"/><path d="M10 15l5-3-5-3z" fill="currentColor"/>'),
      email: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>')
    };
    const L = [['facebook', st.facebook, 'Facebook'], ['instagram', st.instagram, 'Instagram'], ['whatsapp', st.whatsapp && 'https://wa.me/' + st.whatsapp, 'WhatsApp'], ['tiktok', st.tiktok, 'TikTok'], ['youtube', st.youtube, 'YouTube'], ['email', st.email && 'mailto:' + st.email, st.email || 'Email']];
    return '<div class="soc ' + (cls || '') + '">' + L.filter((x) => x[1]).map((x) => '<a class="sl" target="_blank" rel="noopener" aria-label="' + x[2] + '" href="' + TZ.esc(x[1]) + '">' + I[x[0]] + '<span>' + TZ.esc(x[2]) + '</span></a>').join('') + '</div>';
  };

  /* ---------- governorates ---------- */
  TZ.govs = ['القاهرة', 'الجيزة', 'الإسكندرية', 'القليوبية', 'الشرقية', 'الدقهلية', 'البحيرة', 'المنوفية', 'الغربية', 'كفر الشيخ', 'دمياط', 'بورسعيد', 'الإسماعيلية', 'السويس', 'شمال سيناء', 'جنوب سيناء', 'الفيوم', 'بني سويف', 'المنيا', 'أسيوط', 'سوهاج', 'قنا', 'الأقصر', 'أسوان', 'البحر الأحمر', 'الوادي الجديد', 'مطروح'];

  /* ---------- boot ---------- */
  TZ.boot = async (init) => {
    applyDir(); await TZ.layout(); cookieBar();
    TZ.onLang(() => init()); await init(); TZ.reveal();
    const c = TZ.consent(); if (c && c.analytics) TZ.track('PageView');
  };
})();

/* ===== motion layer ===== */
(function () {
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches, q = location.search, d = document.documentElement;
  // 1) splash: once per session, skippable, ~1.4s
  var spl = document.getElementById('spl'), seen = false; try { seen = sessionStorage.getItem('tz_spl') === '1'; } catch (e) {}
  if (q.indexOf('splash=1') > -1) seen = false;
  if (!spl || RM || seen) { d.classList.add('nospl'); } else {
    var hide = function () { var sp = spl; if (!sp) return; spl = null; sp.classList.add('out'); try { sessionStorage.setItem('tz_spl', '1'); } catch (e) {} setTimeout(function () { sp.remove(); }, 450); };
    spl.addEventListener('click', hide); setTimeout(hide, 1400);
  }
  // 2) marquee strip after hero (text editable in admin: settings.store.marquee_ar / marquee_en)
  var DEF = { ar: ['شحن لكل مصر', 'الدفع عند الاستلام', 'من أجل راحتك', 'TOP ZERO'], en: ['Shipping across Egypt', 'Cash on delivery', 'For your comfort', 'TOP ZERO'] };
  function addMq() {
    var hero = document.querySelector('.hero'); if (!hero || document.querySelector('.mq')) return;
    if (!hero.querySelector('.glow')) { var g = document.createElement('i'); g.className = 'glow'; hero.appendChild(g); }
    var st = {}; try { st = (window.TZ && TZ.settingsCache && TZ.settingsCache.store) || {}; } catch (e) {}
    var go = function (st2) { var lang = (window.TZ && TZ.lang) || 'ar', raw = st2 && (lang === 'ar' ? st2.marquee_ar : st2.marquee_en), items = raw ? String(raw).split(/[|\n]/).map(function (x) { return x.trim(); }).filter(Boolean) : DEF[lang === 'ar' ? 'ar' : 'en'];
      if (!items.length || document.querySelector('.mq')) return; var one = items.map(function (t) { var s = document.createElement('span'); s.textContent = t; return s.outerHTML; }).join(''), rep = one; while (rep.length < 600) rep += one;
      var el = document.createElement('div'); el.className = 'mq'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<div class="mt">' + rep + rep + '</div>'; hero.insertAdjacentElement('afterend', el); };
    if (window.TZ && TZ.settings) TZ.settings().then(function (s) { go(s && s.store); }, function () { go(null); }); else go(null);
  }
  var app = document.getElementById('app'); if (app) { new MutationObserver(addMq).observe(app, { childList: true }); addMq(); }
})();


/* ============ v2 "ATELIER" motion layer ============ */
(() => {
  const hd = document.querySelector('.hd');
  const hero = document.querySelector('.hero');
  const bar = document.createElement('div');
  bar.id = 'v2prog';
  bar.style.cssText = 'position:fixed;top:0;inset-inline-start:0;height:3px;width:0;background:var(--lime);z-index:200;transition:width .12s linear;pointer-events:none';
  document.body.appendChild(bar);
  const onScroll = () => {
    const y = window.scrollY || 0;
    if (hd) hd.classList.toggle('stuck', y > 40);
    if (hero) hero.style.setProperty('--py', Math.min(y * 0.22, 90) + 'px');
    const h = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = (h > 0 ? (y / h) * 100 : 0) + '%';
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();
  const st = document.createElement('style');
  st.textContent = '.hero .in{transform:translateY(var(--py,0));transition:transform .1s linear}';
  document.head.appendChild(st);
  // reveal on scroll for anything the app adds later
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    const scan = () => document.querySelectorAll('.reveal:not(.in)').forEach((el) => io.observe(el));
    scan();
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  }
  // number count-up for stat blocks
  document.querySelectorAll('[data-count]').forEach((el) => {
    const to = +el.dataset.count; let n = 0;
    const t = setInterval(() => { n += Math.max(1, Math.round(to / 24)); if (n >= to) { n = to; clearInterval(t); } el.textContent = n; }, 28);
  });
})();

/* ===== v2 link guard: keep preview links inside the v2 copy ===== */
(function () {
  const PAGES = ['index', 'shop', 'product', 'cart', 'checkout', 'account', 'wishlist', 'track', 'about', 'contact', 'faq', 'privacy', 'terms', 'shipping', 'landing', 'invoice', 'admin'];
  const fix = (a) => {
    const h = a.getAttribute('href'); if (!h) return;
    const m = /^([A-Za-z0-9_-]+)\.html(\?.*)?$/.exec(h);
    if (!m) return;
    const n = m[1].toLowerCase();
    if (n.indexOf('v2-') === 0 || PAGES.indexOf(n) < 0) return;
    a.setAttribute('href', 'v2-' + h);
  };
  const run = () => { try { document.querySelectorAll('a[href]').forEach(fix); } catch (e) {} };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  new MutationObserver(run).observe(document.documentElement, { childList: true, subtree: true });
})();

/* ===== big-store layer: trust strip, mega menu, cart drawer ===== */
(function () {
  const L = () => (window.TZ && TZ.lang === 'ar');
  const ar = (a, b) => (L() ? a : b);

  /* trust badges */
  TZ.trust = () => {
    const it = [[ar('🚚', '🚚'), ar('شحن لكل محافظات مصر', 'Shipping across Egypt')], [ar('💵', '💵'), ar('الدفع عند الاستلام', 'Cash on delivery')], [ar('↩', '↩'), ar('استبدال خلال ١٤ يوم', '14-day exchange')], [ar('💬', '💬'), ar('دعم على واتساب', 'WhatsApp support')]];
    return `<div class="trust">${it.map(([i, t]) => `<div class="tr reveal"><i>${i}</i><span>${t}</span></div>`).join('')}</div>`;
  };

  /* mega menu under the shop nav item */
  async function mega() {
    const nav = document.getElementById('nav');
    if (!nav) return;
    const link = [...nav.querySelectorAll('a')].find((a) => /shop/.test(a.getAttribute('href') || ''));
    if (!link || link.dataset.mega === '1') return;
    let cats = [];
    try { cats = (await TZ.categories()).filter((c) => !c.parent_id).slice(0, 6); } catch (e) { cats = []; }
    if (!cats.length) return;
    link.dataset.mega = '1';
    link.classList.add('hasmega');
    /* promo card only when a real discount is live and the admin switch is on */
    let on = true;
    try { const st = await TZ.settings(); on = !(st.links && st.links.offers === false); } catch (e) {}
    let offers = [];
    try { offers = (await TZ.products({ flag: 'sale' })).filter((x) => x.old_price && +x.old_price > +x.price); } catch (e) { offers = []; }
    if (!offers.length) { try { offers = (await TZ.products({ sort: 'new', limit: 40 })).filter((x) => x.old_price && +x.old_price > +x.price); } catch (e) { offers = []; } }
    let promo = '';
    if (false && on && offers.length) {
      const best = offers.slice().sort((a, b) => (1 - a.price / a.old_price) < (1 - b.price / b.old_price) ? 1 : -1)[0];
      const off = Math.round((1 - best.price / best.old_price) * 100);
      promo = `<a class="mega-promo" href="v2-shop.html?flag=sale"><span>${ar('خصم حتى', 'Up to')} ${off}%</span><b>${TZ.esc(TZ.L(best, 'name'))}</b><i>${ar(`خصومات على ${offers.length} ${offers.length === 1 ? 'منتج' : 'منتجات'} · شوف العروض`, `Offers on ${offers.length} item${offers.length > 1 ? 's' : ''} · see deals`)}</i></a>`;
    }
    const p = document.createElement('div');
    p.className = 'mega' + (promo ? '' : ' nopromo');
    p.innerHTML = `<div class="mega-in"><div class="mega-cols"><b>${ar('تسوق حسب القسم', 'Shop by category')}</b>${cats.map((c) => `<a href="v2-shop.html?cat=${encodeURIComponent(c.slug)}">${TZ.esc(TZ.L(c, 'name'))}</a>`).join('')}<a class="all" href="v2-shop.html">${ar('كل المنتجات ←', 'All products →')}</a></div>${promo}</div>`;
    const hd = link.closest('header') || nav.parentElement;
    hd.appendChild(p);
    let t;
    const open = () => { clearTimeout(t); p.classList.add('on'); link.classList.add('on'); };
    const close = () => { t = setTimeout(() => { p.classList.remove('on'); link.classList.remove('on'); }, 160); };
    link.addEventListener('mouseenter', open); link.addEventListener('mouseleave', close);
    p.addEventListener('mouseenter', open); p.addEventListener('mouseleave', close);
    link.addEventListener('click', (e) => { if (window.innerWidth > 820) { e.preventDefault(); open(); } });
  }
  const bootMega = () => setTimeout(() => { mega().catch(() => {}); }, 600);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootMega); else bootMega();
  document.addEventListener('click', () => {});
  window.addEventListener('resize', () => { const p = document.querySelector('.mega'); if (p && window.innerWidth <= 820) p.classList.remove('on'); });

  /* cart drawer */
  let drw = null;
  function shell() {
    if (drw && document.body.contains(drw)) return drw;
    const ov = document.createElement('div'); ov.className = 'ov'; ov.id = 'ov'; ov.onclick = close;
    drw = document.createElement('aside'); drw.className = 'drw'; drw.id = 'drw';
    drw.innerHTML = `<div class="drw-h"><b>${ar('سلتك', 'Your cart')}</b><button class="ic" id="drwX" aria-label="close">✕</button></div><div class="drw-b" id="drwB"></div><div class="drw-f"><div class="drw-s"><span>${ar('الإجمالي', 'Total')}</span><b id="drwT"></b></div><a class="btn red" href="v2-checkout.html">${ar('إتمام الطلب', 'Checkout')}</a><a class="btn o" href="v2-cart.html">${ar('عرض السلة', 'View cart')}</a></div>`;
    document.body.appendChild(ov); document.body.appendChild(drw);
    drw.querySelector('#drwX').onclick = close;
    return drw;
  }
  function render() {
    const c = TZ.cart.get(), b = document.getElementById('drwB');
    if (!b) return;
    b.innerHTML = c.length ? c.map((x, i) => `<div class="drw-i"><img src="${TZ.esc(x.image)}" alt=""><div class="drw-m"><a href="v2-product.html?p=${encodeURIComponent(x.slug)}">${TZ.esc(TZ.L(x, 'name'))}</a><small>${TZ.esc(x.color)} / ${TZ.esc(x.size)}</small><div class="drw-q"><button data-m="${i}">−</button><span>${x.qty}</span><button data-p="${i}">+</button></div></div><div class="drw-p">${TZ.money(x.price * x.qty)}</div></div>`).join('') : `<p class="mut c" style="padding:30px 0">${ar('السلة فاضية', 'Your cart is empty')}</p>`;
    document.getElementById('drwT').textContent = TZ.money(c.reduce((a, y) => a + y.price * y.qty, 0));
    b.querySelectorAll('[data-m]').forEach((x) => (x.onclick = () => { const n = TZ.cart.get(); n[+x.dataset.m].qty--; TZ.cart.set(n.filter((y) => y.qty > 0)); render(); }));
    b.querySelectorAll('[data-p]').forEach((x) => (x.onclick = () => { const n = TZ.cart.get(); const y = n[+x.dataset.p]; y.qty = Math.min(y.qty + 1, y.max || 99); TZ.cart.set(n); render(); }));
  }
  function open() { shell(); render(); requestAnimationFrame(() => { drw.classList.add('on'); document.getElementById('ov').classList.add('on'); document.body.classList.add('noscroll'); }); }
  function close() { if (!drw) return; drw.classList.remove('on'); const o = document.getElementById('ov'); if (o) o.classList.remove('on'); document.body.classList.remove('noscroll'); }
  TZ.openCart = open; TZ.closeCart = close;
  const add = TZ.cart.add.bind(TZ.cart);
  TZ.cart.add = function (item) { add(item); try { open(); } catch (e) {} };
})();

/* ===== cart reminder: floating mini-cart pill + gentle nudge ===== */
(function () {
  const AR = () => TZ.lang === 'ar';
  const SKIP = ['cart', 'checkout'];
  let pill = null, bubble = null, t = null, lastNudge = 0;
  const money = (n) => TZ.money(n);

  function build() {
    pill = document.createElement('div');
    pill.className = 'pill';
    pill.id = 'pill';
    pill.innerHTML = `<span class="pi">🛍</span><span class="pt"><b id="pillC"></b><small id="pillT"></small></span><button class="pb" id="pillB">${AR() ? 'اعرض السلة' : 'View cart'}</button><div class="nb" id="pillN"></div>`;
    document.body.appendChild(pill);
    bubble = pill.querySelector('#pillN');
    pill.querySelector('#pillB').onclick = (e) => { e.stopPropagation(); TZ.openCart(); };
    pill.addEventListener('click', () => TZ.openCart());
  }
  function data() {
    const c = TZ.cart.get();
    return { n: c.reduce((a, b) => a + b.qty, 0), v: c.reduce((a, b) => a + b.price * b.qty, 0), items: c.length };
  }
  function sync() {
    if (!pill) build();
    const page = document.body.dataset.page || '';
    const d = data();
    const open = document.getElementById('drw') && document.getElementById('drw').classList.contains('on');
    if (!d.n || SKIP.includes(page) || open) { pill.classList.remove('on'); clearTimeout(t); return; }
    pill.querySelector('#pillC').textContent = AR() ? `${d.n} ${d.n === 1 ? 'قطعة' : 'قطع'} في سلتك` : `${d.n} item${d.n > 1 ? 's' : ''} in your cart`;
    pill.querySelector('#pillT').textContent = money(d.v);
    pill.classList.add('on');
    if (!t) t = setTimeout(nudge, 45000);
  }
  function nudge() {
    t = null;
    if (!pill || !pill.classList.contains('on')) return;
    const now = Date.now();
    if (now - lastNudge < 600000) return;
    lastNudge = now;
    bubble.textContent = AR() ? 'المنتج لسه مستنيك في السلة 👌' : 'Your item is still waiting in the cart 👌';
    pill.classList.add('nudge');
    bubble.classList.add('on');
    setTimeout(() => { bubble.classList.remove('on'); pill.classList.remove('nudge'); }, 7000);
  }
  TZ.pillNudge = nudge;
  TZ.pillSync = sync;

  const b = TZ.badges;
  TZ.badges = function () { b.apply(null, arguments); try { sync(); } catch (e) {} };
  document.addEventListener('DOMContentLoaded', () => setTimeout(sync, 400));
  window.addEventListener('load', () => setTimeout(sync, 600));
  setInterval(sync, 4000);
})();

/* ===== offers bubble: floating circle with the live discount ===== */
(function () {
  const AR = () => TZ.lang === 'ar';
  const SKIP = ['cart', 'checkout'];
  let bub = null, pop = null, label = null;

  async function build() {
    if (bub) return;
    let list = [];
    try { list = (await TZ.products({ flag: 'sale' })).filter((x) => x.old_price && +x.old_price > +x.price); } catch (e) { list = []; }
    if (!list.length) { try { list = (await TZ.products({ sort: 'new', limit: 40 })).filter((x) => x.old_price && +x.old_price > +x.price); } catch (e) { list = []; } }
    if (!list.length) return;
    let on = true;
    try { const st = await TZ.settings(); on = !(st.links && st.links.offers === false); } catch (e) {}
    if (!on) return;
    const best = list.slice().sort((a, b) => (a.price / a.old_price) - (b.price / b.old_price))[0];
    const off = Math.round((1 - best.price / best.old_price) * 100);

    bub = document.createElement('button');
    bub.type = 'button';
    bub.className = 'off-bub';
    bub.id = 'offBub';
    bub.setAttribute('aria-label', AR() ? 'عروض' : 'Offers');
    bub.innerHTML = `<span>${off}%</span><i>${AR() ? 'خصم' : 'off'}</i><em class="lbl">${AR() ? `خصم حتى ${off}%` : `Up to ${off}% off`}</em>`;

    pop = document.createElement('div');
    pop.className = 'off-pop';
    pop.id = 'offPop';
    pop.innerHTML = `<a class="mega-promo" href="v2-shop.html?flag=sale"><span>${AR() ? 'خصم حتى' : 'Up to'} ${off}%</span><b>${TZ.esc(TZ.L(best, 'name'))}</b><i>${AR() ? `خصومات على ${list.length} ${list.length === 1 ? 'منتج' : 'منتجات'} · شوف العروض` : `Offers on ${list.length} item${list.length > 1 ? 's' : ''} · see deals`}</i></a>`;

    document.body.appendChild(bub);
    document.body.appendChild(pop);
    label = bub.querySelector('.lbl');

    bub.onclick = (e) => { e.stopPropagation(); pop.classList.toggle('on'); };
    document.addEventListener('click', (e) => { if (!pop.contains(e.target) && e.target !== bub) pop.classList.remove('on'); });

    const page = document.body.dataset.page || '';
    if (!SKIP.includes(page)) {
      setTimeout(() => { bub.classList.add('on'); label.classList.add('on'); setTimeout(() => label.classList.remove('on'), 6000); }, 2500);
    }
  }
  const boot = () => setTimeout(() => { build().catch(() => {}); }, 900);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
/* THEME_SWITCH: day (Journal) / night (Noir) toggle, v2 preview only. ?dir=1|2 forces a mode. Choice saved in localStorage tz_theme. */
(function(){
  try{
    var CSS={1:`:root{--bg:#f6f3ec!important;--fg:#151311!important;--mut:#7c7468!important;--line:#ddd5c6!important;--soft:#ece5d8!important;--r:0px!important;--sh:0 18px 40px rgba(21,19,17,.10)!important;--lime:#c8f24a!important;--lime-d:#a8d424!important;--lime-soft:#eef7cf!important} body{font-family:'Cairo',sans-serif} .topbar{background:var(--fg);color:var(--bg);letter-spacing:.16em;font-size:10.5px;text-transform:uppercase;padding:9px 10px;font-weight:600} header.hd{background:rgba(246,243,236,.94);border-bottom:1px solid var(--fg);backdrop-filter:blur(6px)} .hd .row{height:78px;gap:20px} .logo{letter-spacing:.3em;font-weight:800;font-size:15px} .logo img{border-radius:0;height:34px;width:34px} .nav{gap:24px}.nav a{font-size:12px;letter-spacing:.12em;text-transform:uppercase;font-weight:700} .nav a::after{height:1px;bottom:-6px} .sbox{border-radius:0;border-color:var(--line)}.sbox input{width:190px;font-size:13px} .ic{width:38px;height:38px;border-radius:0} .wrap{max-width:1240px;padding:0 22px} .hero{margin:0;border-radius:0;min-height:min(80vh,640px);border:1px solid var(--fg);background-color:#151311;align-items:flex-end} .hero::before{background:linear-gradient(0deg,rgba(21,19,17,.82),rgba(21,19,17,.28) 60%,rgba(21,19,17,.12))} [dir=rtl] .hero::before{background:linear-gradient(0deg,rgba(21,19,17,.82),rgba(21,19,17,.28) 60%,rgba(21,19,17,.12))} .hero .in{padding:52px 46px;max-width:720px} .hero h1{font-size:clamp(38px,7.4vw,92px);line-height:.95;letter-spacing:-.025em;font-weight:800;margin:0 0 14px} .hero p{font-size:15px;letter-spacing:.05em;opacity:.86;max-width:46ch;margin:0 0 26px} .hero .btn{background:var(--bg);color:var(--fg);border-color:var(--bg);border-radius:0;padding:15px 34px;font-size:11.5px;letter-spacing:.2em;text-transform:uppercase} .btn{border-radius:0;padding:12px 26px;letter-spacing:.06em} .btn.o{border-width:1px} .btn.sm{padding:7px 16px;font-size:12px} .trust{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);margin:0;padding:0;background:transparent} .trust .tr{border-inline-end:1px solid var(--line);padding:20px 18px;display:flex;gap:12px;align-items:center;background:transparent;border-radius:0} .trust .tr:last-child{border-inline-end:0} .trust .tr i{font-size:19px} .trust .tr span{font-size:12px;letter-spacing:.04em} .sec{margin:72px 0} .sec h2{font-size:11.5px;letter-spacing:.24em;text-transform:uppercase;font-weight:800;border-bottom:1px solid var(--fg);padding-bottom:12px;margin-bottom:26px;align-items:center} .sec h2 a{font-size:10.5px;letter-spacing:.18em;color:var(--mut);text-transform:uppercase} .grid{grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:30px 26px} @media(max-width:560px){.grid{grid-template-columns:repeat(2,1fr);gap:22px 12px}} .card{border:0;border-radius:0;background:transparent} .card:hover{transform:none;box-shadow:none} .card .im{aspect-ratio:3/4;border-radius:0;background:var(--soft)} .card:hover .im img{transform:scale(1.04)} .card .bd{padding:13px 0 0} .card .nm{font-size:13.5px;font-weight:600;letter-spacing:.01em} .pr b{font-size:14px;font-weight:800}.pr s{font-size:12px} .disc{background:var(--fg);color:var(--bg);border-radius:0;font-size:10.5px;letter-spacing:.14em;padding:4px 9px;font-weight:700} .bdg i{border-radius:0;border:1px solid var(--line);background:var(--bg);font-size:10px;letter-spacing:.1em;font-weight:600} .fav{border-radius:0;box-shadow:none;border:1px solid var(--line);background:var(--bg)} .cats{grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:0;border:1px solid var(--line)} .cats a{background:transparent;border-radius:0;border-inline-end:1px solid var(--line);font-size:11.5px;letter-spacing:.2em;text-transform:uppercase;padding:44px 12px;font-weight:700} .cats a:last-child{border-inline-end:0} .cats a:hover{background:var(--fg);color:var(--bg);transform:none} @media(max-width:560px){.cats{grid-template-columns:1fr 1fr}.cats a{border-bottom:1px solid var(--line);padding:26px 10px;font-size:10.5px}} .box{border-radius:0;background:transparent} .side{border-radius:0}.side a{border-radius:0} input,select,textarea{border-radius:0;background:transparent} .pill,.msg{border-radius:0} footer.ft{background:#151311;color:#b9b2a4;margin-top:96px;border-radius:0} .ft h4{letter-spacing:.2em;text-transform:uppercase;font-size:11px;color:var(--bg)} .ft a{font-size:13px} .ft .cp{letter-spacing:.06em} @keyframes d1Zoom{from{background-size:100% auto}to{background-size:108% auto}} .hero.hasimg{animation:d1Zoom 18s ease-out forwards} .card{transition:transform .45s cubic-bezier(.19,1,.22,1)} .card:hover{transform:translateY(-3px)} .card .im::after{content:"";position:absolute;inset:0;background:rgba(21,19,17,0);transition:background .45s} .card:hover .im::after{background:rgba(21,19,17,.05)} .card .nm{transition:color .3s} .card:hover .nm{text-decoration:underline;text-underline-offset:4px} .sec h2{overflow:hidden} .sec h2::before{content:"";flex:0 0 0;height:1px;background:var(--fg);transition:flex .7s cubic-bezier(.19,1,.22,1)} .sec h2.reveal.in::before{flex:0 0 28px;margin-inline-end:14px} .btn{position:relative;overflow:hidden} .btn::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 20%,rgba(255,255,255,.28),transparent 80%);transform:translateX(-120%);transition:transform .7s} .btn:hover::after{transform:translateX(120%)} .cats a{transition:background .35s,color .35s,letter-spacing .35s} .cats a:hover{letter-spacing:.3em} @media (prefers-reduced-motion: reduce){*{animation:none!important;transition:none!important}}`,2:`:root{--bg:#0a0a0a!important;--fg:#f3f3f0!important;--mut:#8e8e89!important;--line:#232323!important;--soft:#141414!important;--r:8px!important;--sh:0 22px 60px rgba(0,0,0,.6)!important;--lime:#b8f43c!important;--lime-d:#9ad81f!important;--lime-soft:#1b2410!important;--fg-rgb:243,243,240!important;--bg-rgb:10,10,10!important} body{background:var(--bg);color:var(--fg)} .topbar{background:var(--lime);color:#0a0a0a;font-weight:800;font-size:11.5px;letter-spacing:.02em;padding:8px} header.hd{background:rgba(10,10,10,.86);border-bottom:1px solid var(--line);backdrop-filter:blur(14px)} .hd .row{height:72px} .logo{letter-spacing:.16em;font-weight:900;font-size:16px} .nav a{font-size:14px;letter-spacing:.02em;font-weight:700} .nav a::after{background:var(--lime);height:2px} .sbox{border-color:var(--line);background:#111}.sbox input{background:transparent} .ic:hover{background:#1b1b1b} .hero{border-radius:14px;border:1px solid var(--line);min-height:min(74vh,600px);background-color:#101010} .hero::before{background:linear-gradient(90deg,rgba(0,0,0,.85),rgba(0,0,0,.25) 65%,rgba(0,0,0,0))} [dir=rtl] .hero::before{background:linear-gradient(270deg,rgba(0,0,0,.85),rgba(0,0,0,.25) 65%,rgba(0,0,0,0))} .hero h1{font-weight:900;letter-spacing:-.03em;line-height:.98;font-size:clamp(34px,6.6vw,80px)} .hero h1::after{content:"";display:block;width:84px;height:6px;background:var(--lime);margin-top:16px;border-radius:3px} .hero p{color:#cfcfc9;font-size:17px;max-width:46ch} .hero .btn{background:var(--lime);color:#0a0a0a;border-color:var(--lime);font-weight:900} .btn{background:var(--lime);color:#0a0a0a;border-color:var(--lime);font-weight:800;border-width:1px} .btn:hover{box-shadow:0 10px 30px rgba(184,244,60,.25)} .btn.o{background:transparent;color:var(--fg);border-color:#333} .btn.o:hover{border-color:var(--lime);color:var(--lime);box-shadow:none} .trust{background:#0f0f0f;border:1px solid var(--line);border-radius:12px;padding:6px} .trust .tr{background:transparent;border-radius:8px} .trust .tr i{filter:grayscale(0)} .trust .tr span{color:#d5d5cf;font-size:13px} .sec h2{font-weight:900;letter-spacing:-.01em} .sec h2 a{color:var(--lime);font-weight:700} .card{background:var(--soft);border-color:var(--line);border-radius:12px} .card .im{background:#1b1b1b} .card .bd{padding:12px 14px 14px} .card .nm{color:#fff;font-weight:700} .pr b{color:var(--lime);font-weight:900} .pr s{color:#7a7a75} .disc{background:var(--lime);color:#0a0a0a;font-weight:900} .bdg i{background:#0a0a0a;color:#e9e9e3;border:1px solid #2c2c2c} .fav{background:#0a0a0a;color:#fff;box-shadow:0 4px 16px rgba(0,0,0,.6)} .fav.on{color:var(--lime)} .cats a{background:var(--soft);border:1px solid var(--line);color:#eaeae4;border-radius:12px} .cats a:hover{background:var(--lime);color:#0a0a0a;border-color:var(--lime)} .box{background:var(--soft);border-color:var(--line);border-radius:12px} .side{background:var(--soft);border-color:var(--line)} .side a.on,.side a:hover{background:#1e1e1e;color:var(--lime)} .tbl th{background:#161616} input,select,textarea{background:#101010;border-color:#2a2a2a;color:#f3f3f0} .pill{background:#1c1c1c;color:#dcdcd6} .msg{background:#161616} footer.ft{background:#050505;border-top:1px solid var(--line)} .ft h4{color:#fff} .ft a{color:#8e8e89}.ft a:hover{color:var(--lime)} .ft .cp{border-top-color:#1c1c1c;color:#6a6a66} .chat{background:#0f0f0f;border-color:var(--line)} .chat .b{background:#131313}.chat .m.a{background:#1e1e1e;color:#eee} .cookie{background:#0f0f0f;border-top-color:var(--line)} @keyframes d2Zoom{from{background-size:100% auto}to{background-size:112% auto}} .hero.hasimg{animation:d2Zoom 16s ease-out forwards} @keyframes d2Glow{0%,100%{box-shadow:0 0 0 rgba(184,244,60,0)}50%{box-shadow:0 0 18px rgba(184,244,60,.45)}} .disc{animation:d2Glow 2.6s ease-in-out infinite} .card{transition:transform .35s cubic-bezier(.19,1,.22,1),box-shadow .35s,border-color .35s} .card:hover{transform:translateY(-6px);border-color:#333;box-shadow:0 24px 50px rgba(0,0,0,.6)} .card:hover .nm{color:var(--lime)} .card:active{transform:scale(.985)} .card .im img{transition:transform .6s cubic-bezier(.19,1,.22,1)} .card:hover .im img{transform:scale(1.06)} .btn{position:relative;overflow:hidden;transition:transform .2s,box-shadow .3s,background .25s} .btn:hover{transform:translateY(-2px)} .btn::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 30%,rgba(255,255,255,.55),transparent 70%);transform:translateX(-130%);transition:transform .65s} .btn:hover::after{transform:translateX(130%)} .nav a::after{transition:transform .3s cubic-bezier(.19,1,.22,1)} .cats a{transition:background .3s,color .3s,transform .3s} .cats a:hover{transform:translateY(-3px)} @media (prefers-reduced-motion: reduce){*{animation:none!important;transition:none!important}} .hero{color:#f3f3f0} .hero h1{color:#fff} .off-bub{background:#0a0a0a!important;color:var(--lime)!important;border:1px solid #2c2c2c} .off-pop{background:#101010;color:#f3f3f0;border:1px solid #2c2c2c} .cart-pill,.cpill{border:1px solid #2c2c2c}`};
    var TG=`.tz-tg{width:40px;height:40px;border-radius:50%;border:1px solid var(--line);background:transparent;color:var(--fg);cursor:pointer;display:grid;place-items:center;font-size:18px;line-height:1;transition:transform .35s cubic-bezier(.19,1,.22,1),background .2s;flex:none;padding:0} .tz-tg:hover{transform:rotate(25deg) scale(1.08);background:var(--soft)} .tz-tg:active{transform:scale(.92)} .tz-tg span{display:block;transition:transform .4s,opacity .3s} @media(max-width:820px){.tz-tg{width:36px;height:36px}}`;
    var q=new URLSearchParams(location.search).get('dir');
    var saved=null; try{saved=localStorage.getItem('tz_theme')}catch(e){}
    var mode=q==='1'?'day':q==='2'?'night':(saved==='day'||saved==='night'?saved:(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches?'night':'day'));
    var st=document.createElement('style'); st.id='dir-style'; document.head.appendChild(st);
    var tgs=document.createElement('style'); tgs.textContent=TG; document.head.appendChild(tgs);
    function apply(m){ mode=m; st.textContent=CSS[m==='night'?2:1]; document.documentElement.setAttribute('data-dir',m==='night'?'2':'1'); document.documentElement.setAttribute('data-theme',m);
      var b=document.getElementById('tzTg'); if(b){ b.firstChild.textContent=m==='night'?'\u2600\uFE0F':'\uD83C\uDF19'; b.setAttribute('aria-label',m==='night'?'\u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u0646\u0647\u0627\u0631\u064A':'\u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u0644\u064A\u0644\u064A'); } }
    apply(mode);
    function mount(){
      if(document.getElementById('tzTg')) return true;
      var row=document.querySelector('header.hd .row, .hd .row'); if(!row) return false;
      var b=document.createElement('button'); b.id='tzTg'; b.className='tz-tg'; b.type='button'; b.innerHTML='<span></span>';
      b.onclick=function(){ var n=mode==='night'?'day':'night'; try{localStorage.setItem('tz_theme',n)}catch(e){} apply(n); };
      var sp=row.querySelector('.sp'); if(sp&&sp.nextSibling) row.insertBefore(b,sp.nextSibling); else row.appendChild(b);
      apply(mode); return true;
    }
    if(!mount()){ var mo=new MutationObserver(function(){ if(mount()) mo.disconnect(); }); mo.observe(document.documentElement,{childList:true,subtree:true}); setTimeout(function(){mo.disconnect()},15000); }
    if(window.matchMedia){ try{ matchMedia('(prefers-color-scheme: dark)').addEventListener('change',function(e){ var s=null; try{s=localStorage.getItem('tz_theme')}catch(x){} if(!s&&!q) apply(e.matches?'night':'day'); }); }catch(e){} }
  }catch(e){}
})();
