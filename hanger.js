/* TOP ZERO - hanger hero + product rail. Mounts itself on the home page; touches nothing else. */
(function () {
  var TZ = window.TZ;
  if (!TZ || !document.body) return;
  var PAGE = document.body.dataset.page;
  if (PAGE === 'product') {
    var want = ''; try { want = new URLSearchParams(location.search).get('color') || ''; } catch (e) {}
    if (want) {
      var norm = function (x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); };
      var tries = 0, iv = setInterval(function () {
        var b = null, all = document.querySelectorAll('#oc button[data-c]');
        for (var i = 0; i < all.length; i++) { if (norm(all[i].dataset.c) === norm(want)) { b = all[i]; break; } }
        if (b) { clearInterval(iv); if (!b.classList.contains('on')) b.click(); }
        else if (++tries > 60) clearInterval(iv);
      }, 150);
    }
    return;
  }
  if (PAGE !== 'index' && PAGE !== 'hanger') return;
  var MASK = 'data:image/png;base64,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';
  var HOOK = '<svg class="hz-hook" viewBox="0 0 56 66" aria-hidden="true"><path d="M28 66V20a10 10 0 0 1 20 0v6"/></svg>';
  var HANGER = '<svg class="hz-hanger" viewBox="0 0 720 968" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><g mask="url(#hzNeckMask)"><path d="M360 14L337 33"/><path d="M360 14L384 33"/></g></svg>';
  var CSS = ''
  + '.hz-defs{position:absolute;width:0;height:0;overflow:hidden}'
  + '.hz-hero{position:relative;margin:0 0 6px;padding:0 0 4px;display:flex;flex-direction:column;align-items:center;overflow:hidden;background:transparent}'
  + '.hz-line{width:min(100%,980px);height:8px;border-radius:2px;background:#0b0b0b;box-shadow:0 5px 12px #0002;position:relative;margin-top:18px}'
  + '.hz-line:before,.hz-line:after{content:"";position:absolute;top:-2px;width:12px;height:12px;border-radius:3px;background:#b8f43c;border:1px solid #0b0b0b}'
  + '.hz-line:before{left:-6px}.hz-line:after{right:-6px}'
  + '.hz-hook{width:56px;height:66px;margin-top:-14px;fill:none;stroke:#0b0b0b;stroke-width:4;stroke-linecap:round;stroke-linejoin:round;position:relative;z-index:4}'
  + '.hz-stage{position:relative;width:min(100%,560px);aspect-ratio:720/968;max-height:min(55svh,540px);margin-top:-10px;perspective:2200px;perspective-origin:50% 44%;touch-action:pan-y;user-select:none;cursor:grab}'
  + '.hz-stage.grab{cursor:grabbing}'
  + '.hz-rig{position:absolute;inset:0;transform:rotateY(var(--rot,0deg));transform-origin:50% 0;transform-style:preserve-3d;will-change:transform;transition:transform .9s cubic-bezier(.78,0,.22,1)}'
  + '.hz-stage.dragging .hz-rig{transition:none}'
  + '.hz-face{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;transform-style:preserve-3d}'
  + '.hz-face.b{transform:rotateY(180deg)}'
  + '.hz-face img{display:block;width:100%;height:100%;object-fit:contain;pointer-events:none;-webkit-user-drag:none;filter:drop-shadow(0 calc(24px - 16px*var(--depth,0)) calc(24px - 11px*var(--depth,0)) rgba(11,11,11,calc(.16 - .07*var(--depth,0)))) brightness(calc(1 - .05*var(--depth,0))) blur(calc(.8px*var(--depth,0)))}'
  + '.hz-hanger{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible;backface-visibility:hidden}'
  + '.hz-hanger path{fill:none;stroke:#141414;stroke-width:5;stroke-linejoin:round;stroke-linecap:round}'
  + '.hz-stage.notri .hz-hanger{display:none}'
  + '.hz-meta{display:flex;flex-direction:column;align-items:center;gap:10px;padding:2px 18px 18px}'
  + '.hz-top{display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap}'
  + '.hz-btns{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap}'
  + '.hz-meta b{font-size:18px;font-weight:800;white-space:nowrap}'
  + '.hz-meta em{font-style:normal;background:#b8f43c;color:#101010;font-weight:900;font-size:13px;padding:5px 12px;box-shadow:2px 2px 0 #0b0b0b;white-space:nowrap;flex:0 0 auto}'
  + '.hz-meta a{background:#0b0b0b;color:#fff;text-decoration:none;font-weight:800;font-size:13px;padding:9px 16px;border-radius:24px;white-space:nowrap;flex:0 0 auto}'
  + '.hz-meta a.hz-cta{background:#b8f43c;color:#101010;box-shadow:2px 2px 0 #0b0b0b}'
  + '.hz-sec-h{display:flex;align-items:center;justify-content:space-between;gap:12px}'
  + '.hz-more{color:#101010;background:#b8f43c;text-decoration:none;font-weight:900;font-size:13px;padding:8px 14px;border-radius:22px;box-shadow:2px 2px 0 #0b0b0b;white-space:nowrap}'
  + '.hz-home{margin:26px 0 10px}'
  + '.hz-flip2{position:relative;display:block;width:100%;height:100%;transition:transform .55s cubic-bezier(.6,0,.3,1);transform-style:preserve-3d}'
  + '.hz-flip2 img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;backface-visibility:hidden}'
  + '.hz-flip2 img.b{transform:rotateY(180deg)}'
  + '.hz-flip2.on{transform:rotateY(180deg)}'
  + '.hz-flip2.nob img{position:relative}'
  + '.hz-nm{text-decoration:none;color:inherit}'
  + '.hz-hero{cursor:pointer}'
  + '.hz-page{padding:18px 0 30px}.hz-page>h1{font-size:26px;font-weight:900;margin:0 18px 4px}.hz-page>p.mut{margin:0 18px 10px;color:#8a8a85;font-size:13px;font-weight:700}'
  + '.hz-page .hz-sec{margin-top:0}.hz-page .hz-sec-h{display:none}'
  + '.hz-page .hz-line2{display:none}'
  + '.hz-page .hz-scroll{padding-top:6px}'
  + '@media(max-width:600px){.hz-stage{max-height:min(46svh,430px)}body{padding-bottom:92px}'
  + 'body[data-page="index"] .off-bub{top:auto;bottom:118px}'
  + 'body[data-page="index"] .off-pop{top:auto;bottom:108px}}'
  + '@media(min-width:601px){body[data-page="index"] .off-bub{top:auto;bottom:120px}'
  + 'body[data-page="index"] .off-pop{top:auto;bottom:110px}'
  + 'body[data-page="hanger"] .off-bub{top:auto;bottom:120px}'
  + 'body[data-page="hanger"] .off-pop{top:auto;bottom:110px}}'
  + '.hz-hint{font-size:11px;color:#8a8a85;font-weight:700;margin:0 0 2px}'
  + '.hz-sec{max-width:1180px;margin:8px auto 26px;padding:0 12px}'
  + '.hz-sec-h{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:0 0 6px}'
  + '.hz-sec-h h2{margin:0;font-size:20px;font-weight:900}'
  + '.hz-sec-h span{font-size:12px;color:#8a8a85;font-weight:800}'
  + '.hz-line2{height:7px;border-radius:2px;background:#0b0b0b;box-shadow:0 4px 10px #0001;margin:0 4px}'
  + '.hz-scroll{display:flex;gap:6px;overflow-x:auto;scroll-snap-type:x mandatory;padding:0 0 6px;scrollbar-width:none;touch-action:pan-x;cursor:grab;-webkit-overflow-scrolling:touch}' + '.hz-scroll.dragging{scroll-snap-type:none;cursor:grabbing;scroll-behavior:auto}'
  + '.hz-scroll::-webkit-scrollbar{display:none}'
  + '.hz-scroll.few{justify-content:center}.hz-scroll.few .hz-slot{flex:1 1 0;width:auto;min-width:0}'
  + '.hz-slot{position:relative;flex:0 0 auto;width:clamp(150px,29vw,214px);scroll-snap-align:center;padding-top:46px}'
  + '.hz-slot .hz-hook{position:absolute;top:6px;left:50%;transform:translateX(-50%);width:44px;height:52px;margin:0;z-index:3;stroke-width:3.6}'
  + '.hz-piece{display:block;width:100%;position:relative;border:0;background:none;padding:0;cursor:pointer}'
  + '.hz-hang{position:relative;display:block;width:100%;aspect-ratio:720/968}'
  + '.hz-hang img{display:block;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 14px 14px rgba(11,11,11,.15));pointer-events:none}'
  + '.hz-pill{display:block;margin:2px auto 0;background:#b8f43c;color:#101010;font-weight:900;font-size:12px;padding:5px 12px;border-radius:20px;border:1.5px solid #0b0b0b;width:max-content;cursor:pointer}'
  + '.hz-nm{display:block;text-align:center;margin-top:6px;font-weight:900;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 4px}'
  + '.hz-empty{display:grid;place-items:center;gap:4px;height:100%;border:1.5px dashed #d9d9d3;border-radius:10px;color:#8a8a85;font-size:12px;font-weight:800;text-align:center;padding:10px}'
  + '.hz-nav{display:flex;align-items:center;justify-content:center;gap:12px;padding:6px 0 0}'
  + '.hz-nav button{width:38px;height:38px;border-radius:50%;border:1px solid #e2e2dd;background:#fff;font-size:15px;cursor:pointer}'
  + '.hz-nav span{font-size:12px;font-weight:900;color:#6b6b66}'
  + '.hz-sheet{position:fixed;inset:0;z-index:9999;display:none;place-items:end center;background:#0b0b0bcc}'
  + '.hz-sheet.on{display:grid}'
  + '.hz-card{width:min(520px,100%);max-height:92svh;display:flex;flex-direction:column;overflow:hidden;background:#fff;border-radius:14px 14px 0 0;padding:16px;position:relative;font-family:inherit}'
  + '.hz-card .hz-x{position:absolute;top:10px;inset-inline-start:10px;z-index:6;width:34px;height:34px;border-radius:50%;border:1px solid #e2e2dd;background:#fff;font-size:15px;box-shadow:0 2px 8px #0001;cursor:pointer}'
  + '.hz-card .hz-body{overflow:auto;flex:1 1 auto}'
  + '.hz-stage2{position:relative;height:min(38svh,300px);background:radial-gradient(ellipse at 50% 56%,#fff,#f5f5f2 88%);border:1px solid #e6e6e2;border-radius:8px;margin:6px 0 12px}'
  + '.hz-stage2 .hz-hook{position:absolute;top:3px;left:50%;transform:translateX(-50%);width:40px;height:26px;margin:0;z-index:3;stroke-width:3.4}'
  + '.hz-stage2 .hz-flip{position:absolute;inset:32px 10px 10px;transform-style:preserve-3d;transition:transform .9s cubic-bezier(.78,0,.22,1)}'
  + '.hz-stage2 .hz-f{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden}'
  + '.hz-stage2 .hz-f.b{transform:rotateY(180deg)}'
  + '.hz-stage2 img{width:100%;height:100%;object-fit:contain}'
  + '.hz-card h3{margin:0;font-size:19px;font-weight:900}'
  + '.hz-card .hz-pr{display:inline-flex;background:#b8f43c;color:#101010;font-weight:900;font-size:12.5px;padding:5px 12px;box-shadow:2px 2px 0 #0b0b0b;margin:6px 0 10px}'
  + '.hz-card dl{margin:0;font-size:13px}'
  + '.hz-card dl div{display:grid;grid-template-columns:88px 1fr;gap:10px;padding:7px 0;border-bottom:1px solid #eee}'
  + '.hz-card dt{color:#8a8a85;font-weight:800;font-size:12px}'
  + '.hz-card dd{margin:0;font-weight:800}'
  + '.hz-card .hz-acts{display:flex;gap:8px;margin-top:10px;padding-top:10px;border-top:1px solid #eee}'
  + '.hz-card .hz-acts button,.hz-card .hz-acts a{flex:1;text-align:center;text-decoration:none;border:1px solid #e2e2dd;border-radius:8px;padding:11px;font-weight:900;font-size:13px;cursor:pointer;color:inherit;background:#fff}'
  + '.hz-card .hz-acts .go{background:#0b0b0b;color:#fff;border-color:#0b0b0b}'
  + '@media(max-width:600px){.hz-stage{max-height:min(52svh,470px)}.hz-meta{padding:0 12px 14px}}'
  + '@media(max-width:600px){.hz-stage{max-height:min(48svh,calc(100vw * 0.95))}body{padding-bottom:104px}.off-bub,.off-pop{display:none}.hz-meta{padding:2px 10px 6px}.hz-meta b{font-size:16px}.hz-meta em,.hz-meta a{font-size:12px;padding:8px 12px}}';

  var state = { list: [], rot: 0, cur: 0 };
  var $ = function (s, r) { return (r || document).querySelector(s); };

  function style() {
    if ($('#hz-style')) return;
    var st = document.createElement('style'); st.id = 'hz-style'; st.textContent = CSS; document.head.appendChild(st);
    var d = document.createElement('div'); d.className = 'hz-defs'; d.innerHTML = '<svg width="0" height="0" aria-hidden="true"><defs><mask id="hzNeckMask" maskUnits="userSpaceOnUse" x="0" y="0" width="720" height="968"><image href="' + MASK + '" x="0" y="0" width="720" height="120" preserveAspectRatio="none"/></mask></defs></svg>';
    document.body.appendChild(d);
  }

  var CUT = { 'melton-hoodie-76u9': { front: 'hang/5-front-720.webp', back: 'hang/7-back-720.webp' } };
  function imgs(p) {
    var c = CUT[p.slug];
    if (c) return [c.front, c.back];
    try { return (TZ.imgs(p) || []).filter(Boolean); } catch (e) { return []; }
  }

  function heroHTML(p) {
    var im = imgs(p), front = im[0], back = im[1] || '';
    return '<section class="hz-hero" id="hzHero"><span class="hz-hint">اسحب القطعة لتدويرها</span>'
      + '<div class="hz-line"></div>' + HOOK
      + '<div class="hz-stage" id="hzStage"><div class="hz-rig" id="hzRig">'
      + '<div class="hz-face a"><img src="' + front + '" alt="' + TZ.esc(p.name_ar || '') + '" data-aspect="1">' + HANGER + '</div>'
      + (back ? '<div class="hz-face b"><img src="' + back + '" alt="' + TZ.esc(p.name_ar || '') + ' من ورا" data-aspect="0"></div>' : '')
      + '</div></div>'
      + '<div class="hz-meta"><div class="hz-top"><b>' + TZ.esc(p.name_ar || '') + '</b><em>' + TZ.money(p.price) + '</em></div><div class="hz-btns"><a id="hzCta" class="hz-cta" href="hanger.html">شوف الشماعة · كل القطع</a><a href="product.html?slug=' + encodeURIComponent(p.slug) + '">التفاصيل</a></div></div></section>';
  }

  function isCut(url) { return /-front\.png$/i.test(String(url || '')) || /-back\.png$/i.test(String(url || '')); }

  /* one piece per colour that has its own front/back cut-out; a product with no colour cut-outs keeps its single piece */
  function pieces(list) {
    var out = [];
    (list || []).forEach(function (p) {
      var rows = (p.product_images || []).filter(function (r) { return r && r.color && /-front\.png$/i.test(String(r.url)); });
      if (rows.length) {
        var seen = {};
        rows.forEach(function (r) {
          if (seen[r.color]) return; seen[r.color] = 1;
          var base = String(r.url).replace(/-front\.png$/i, '');
          var back = (p.product_images || []).filter(function (b) { return b && b.color === r.color && /-back\.png$/i.test(String(b.url)) && String(b.url).replace(/-back\.png$/i, '') === base; })[0];
          out.push({ p: p, color: r.color, front: r.url, back: back ? back.url : '' });
        });
        return;
      }
      var im = imgs(p);
      if (im.length) out.push({ p: p, color: '', front: im[0], back: im[1] || '' });
    });
    return out;
  }

  function pieceLabel(pc) { return (pc.p.name_ar || '') + (pc.color ? ' — ' + pc.color : ''); }
  function pieceHref(pc) { return 'product.html?slug=' + encodeURIComponent(pc.p.slug) + (pc.color ? '&color=' + encodeURIComponent(pc.color) : ''); }
  function hasCut(p) { return !!(CUT[p.slug] && CUT[p.slug].front); }
  function slotHTML(pc, i) {
    var lab = pieceLabel(pc), cut = isCut(pc.front) || hasCut(pc.p), hasBack = !!pc.back;
    var body = '<span class="hz-hang"><span class="hz-flip2' + (hasBack ? '' : ' nob') + '">'
      + '<img class="f" src="' + pc.front + '" alt="' + TZ.esc(lab) + '" loading="lazy">'
      + (hasBack ? '<img class="b" src="' + pc.back + '" alt="' + TZ.esc(lab) + ' من ورا" loading="lazy">' : '')
      + '</span></span>';
    return '<div class="hz-slot">' + (cut ? HOOK : '') + '<button type="button" class="hz-piece" data-flip="' + i + '"' + (hasBack ? '' : ' title="الضهر لسه مش متقسم"') + '>' + body + '</button>'
      + '<button type="button" class="hz-pill" data-i="' + i + '">' + TZ.money(pc.p.price) + '</button>'
      + '<a class="hz-nm" href="' + pieceHref(pc) + '">' + TZ.esc(lab) + '</a></div>';
  }

  function railHTML(list) {
    return '<section class="hz-sec" id="hzSec"><div class="hz-sec-h"><h2>على الحديدة</h2><span>' + (list.length ? 'كل القطع' : '') + '</span></div>'
      + '<div class="hz-line2"></div>'
      + '<div class="hz-scroll' + (list.length && list.length < 4 ? ' few' : '') + '" id="hzScroll">' + list.map(slotHTML).join('') + '</div>'
      + '<div class="hz-nav"><button type="button" id="hzPrev" aria-label="اللي قبله">→</button><span id="hzIdx" dir="ltr">' + (list.length ? '01 / ' + String(list.length).padStart(2, '0') : '00 / 00') + '</span><button type="button" id="hzNext" aria-label="اللي بعده">←</button></div></section>';
  }

  function homeSecHTML(list) {
    return '<section class="hz-sec hz-home" id="hzSec"><div class="hz-sec-h"><h2>الشماعة</h2><a class="hz-more" href="hanger.html">شوف الشماعة كلها ←</a></div>'
      + '<div class="hz-line2"></div>'
      + '<div class="hz-scroll' + (list.length && list.length < 4 ? ' few' : '') + '" id="hzScroll">' + list.map(slotHTML).join('') + '</div>'
      + '<div class="hz-nav"><button type="button" id="hzPrev" aria-label="اللي قبله">→</button><span id="hzIdx" dir="ltr">' + (list.length ? '01 / ' + String(list.length).padStart(2, '0') : '00 / 00') + '</span><button type="button" id="hzNext" aria-label="اللي بعده">←</button></div></section>';
  }

  function sheetHTML() {
    return '<div class="hz-sheet" id="hzSheet"><div class="hz-card"><button class="hz-x" type="button" id="hzClose" aria-label="قفل">✕</button>'
      + '<div class="hz-body"><div class="hz-stage2"><svg class="hz-hook" viewBox="0 0 40 26" aria-hidden="true"><path d="M20 26V10a7 7 0 0 1 14 0v4"/></svg><div class="hz-flip" id="hzFlip"></div></div>'
      + '<h3 id="hzName">—</h3><div class="hz-pr" id="hzPrice">—</div><dl id="hzSpecs"></dl></div>'
      + '<div class="hz-acts"><button type="button" id="hzTurn">اقلب القطعة</button><a class="go" id="hzGo" href="#">صفحة المنتج</a></div></div></div>';
  }

  function openCard(i) {
    var pc = state.list[i]; if (!pc) return; state.cur = i;
    var p = pc.p || pc, im = [];
    if (pc.front) { im = [pc.front]; if (pc.back) im.push(pc.back); }
    else {
      var all = imgs(p); if (all[0]) im.push(all[0]);
      var b2 = all[1];
      if (b2 && /-back\.png$/i.test(String(b2)) && String(b2).replace(/-back\.png$/i, '') === String(all[0]).replace(/-front\.png$/i, '')) im.push(b2);
    }
    $('#hzName').textContent = pieceLabel(pc);
    $('#hzPrice').textContent = TZ.money(p.price);
    var feats = String(p.features_ar || '').split(/\n+/).filter(Boolean);
    var sizes = [...new Set(((p.product_variants || []).map(function (v) { return v.size; })).filter(Boolean))];
    var cols = [...new Set(((p.product_variants || []).map(function (v) { return v.color; })).filter(Boolean))];
    var rows = feats.map(function (f, k) { return '<div><dt>' + (k ? 'العناية' : 'المواصفات') + '</dt><dd>' + TZ.esc(f) + '</dd></div>'; }).join('');
    if (sizes.length) rows += '<div><dt>المقاسات</dt><dd>' + TZ.esc(sizes.join(' / ')) + '</dd></div>';
    if (cols.length) rows += '<div><dt>اللون</dt><dd>' + TZ.esc(cols.join(' / ')) + '</dd></div>';
    $('#hzSpecs').innerHTML = rows || '<div><dt>المواصفات</dt><dd>—</dd></div>';
    $('#hzFlip').innerHTML = im.length
      ? '<span class="hz-f a"><img src="' + im[0] + '" alt="">' + HANGER + '</span>' + (im[1] ? '<span class="hz-f b"><img src="' + im[1] + '" alt=""></span>' : '')
      : '<span class="hz-f a"><span class="hz-empty" style="inset:14px"><b>' + TZ.esc(p.name_ar || '') + '</b><span>الصورة قادمة</span></span></span>';
    $('#hzFlip').style.transform = 'rotateY(0deg)';
    var tb = $('#hzTurn'); if (tb) { tb.disabled = im.length < 2; tb.style.opacity = im.length < 2 ? '.45' : ''; tb.textContent = im.length < 2 ? 'مفيش ضهر للقطعة دي' : 'اقلب القطعة'; }
    $('#hzGo').href = pieceHref(pc);
    $('#hzSheet').classList.add('on'); document.body.style.overflow = 'hidden';
  }
  function closeCard() { $('#hzSheet').classList.remove('on'); document.body.style.overflow = ''; }

  function wire(hero) {
    var stage = $('#hzStage'), rig = $('#hzRig');
    var down = false, x0 = 0, rot0 = 0, moved = 0;
    function depth() {
      var r = Math.abs(((state.rot % 360) + 360) % 360);
      var c = Math.abs(Math.cos(r * Math.PI / 180));
      stage.style.setProperty('--depth', (1 - c).toFixed(3));
      stage.style.setProperty('--rotd', state.rot.toFixed(1) + 'deg');
    }
    function setRot(v) { state.rot = v; rig.style.setProperty('--rot', v + 'deg'); depth(); }
    stage.addEventListener('pointerdown', function (e) { down = true; x0 = e.clientX; rot0 = state.rot; moved = 0; stage.classList.add('dragging', 'grab'); });
    window.addEventListener('pointermove', function (e) {
      if (!down) return; var dx = e.clientX - x0; moved = Math.max(moved, Math.abs(dx));
      setRot(rot0 - dx * 0.7);
    });
    window.addEventListener('pointerup', function () {
      if (!down) return; down = false; stage.classList.remove('dragging', 'grab');
      var n = ((state.rot % 360) + 360) % 360, face = (n < 90 || n > 270) ? 0 : 1;
      var target = face * 180 + Math.round((state.rot - face * 180) / 360) * 360;
      if (moved < 6) target = (Math.round(state.rot / 180) % 2 ? 0 : 180) + Math.round(state.rot / 360) * 360;
      rig.style.transition = ''; setRot(target);
    });
    stage.addEventListener('click', function () { if (moved < 6) return; });
    // hanger only where the neck mask lines up with the photo
    var im = $('#hzRig .hz-face.a img');
    if (im) {
      var chk = function () { var a = im.naturalWidth / im.naturalHeight; if (!a || Math.abs(a - 720 / 968) > 0.03) stage.classList.add('notri'); };
      if (im.complete) chk(); else im.addEventListener('load', chk);
    }
  }

  function wireRail() {
    var sc = $('#hzScroll'); if (!sc) return;
    var rtl = getComputedStyle(sc).direction === 'rtl';
    var step = function () { return Math.max(200, sc.clientWidth * 0.7); };
    $('#hzPrev').addEventListener('click', function () { sc.scrollBy({ left: (rtl ? 1 : -1) * step(), behavior: 'smooth' }); });
    $('#hzNext').addEventListener('click', function () { sc.scrollBy({ left: (rtl ? -1 : 1) * step(), behavior: 'smooth' }); });
    var drag = null;
    sc.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      drag = { x: e.clientX, left: sc.scrollLeft, moved: 0, id: e.pointerId };
      sc.classList.add('dragging');
    });
    sc.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x;
      if (Math.abs(dx) > drag.moved) drag.moved = Math.abs(dx);
      if (drag.moved > 8) {
        if (sc.setPointerCapture) { try { sc.setPointerCapture(e.pointerId); } catch (err) {} }
        sc.scrollLeft = drag.left + (rtl ? dx : -dx);
        if (e.cancelable) e.preventDefault();
      }
    });
    var end = function () {
      if (!drag) return;
      var m = drag.moved; drag = null;
      sc.classList.remove('dragging');
      if (m > 8) { sc.dataset.dragged = '1'; setTimeout(function () { delete sc.dataset.dragged; }, 80); }
    };
    sc.addEventListener('pointerup', end);
    sc.addEventListener('pointercancel', end);
    sc.addEventListener('pointerleave', end);var nav=$('#hzPrev')?$('#hzPrev').parentNode:null;function navState(){if(!nav)return;var ov=sc.scrollWidth-sc.clientWidth>4;nav.style.display=ov?'':'none';}navState();setTimeout(navState,500);addEventListener('resize',navState);
  }

  function build(list) {
    list = pieces(list);
    state.list = list;
    var d0 = document.createElement('div'); d0.innerHTML = sheetHTML(); document.body.appendChild(d0.firstChild);
    document.addEventListener('click', function (e) {
      var hzsc = document.getElementById('hzScroll');
      if (hzsc && hzsc.dataset.dragged === '1') return;
      var fp = e.target.closest ? e.target.closest('[data-flip]') : null;
      if (fp) { var box = fp.querySelector('.hz-flip2'); if (box && !box.classList.contains('nob')) box.classList.toggle('on'); return; }
      var t = e.target.closest ? e.target.closest('[data-i]') : null;
      if (t && t.closest('#hzSec')) openCard(+t.dataset.i);
      if (e.target.id === 'hzSheet') closeCard();
    });
    $('#hzClose').addEventListener('click', closeCard);
    $('#hzTurn').addEventListener('click', function () {
      var f = $('#hzFlip'); f.style.transform = f.style.transform === 'rotateY(180deg)' ? 'rotateY(0deg)' : 'rotateY(180deg)';
    });
    if (PAGE === 'hanger') {
      var app = document.getElementById('app');
      app.innerHTML = '<div class="wrap hz-page"><h1>الشماعة</h1><p class="mut">كل القطع معلقة على حديدة واحدة. اضغط على أي قطعة تشوف تفاصيلها.</p>'
        + railHTML(list) + '</div>';
      wireRail();
      return;
    }
    var wrap = document.querySelector('#app .wrap') || document.getElementById('app');
    if (!wrap || !list.length) return;
    var box = document.createElement('div');
    box.innerHTML = homeSecHTML(list);
    wrap.appendChild(box.firstChild);
    wireRail();
  }

  function start() {
    var tries = 0;
    var iv = setInterval(function () {
      var app = document.getElementById('app');
      var ready = app && (PAGE === 'hanger' ? true : app.querySelector('.hero'));
      if (ready || ++tries > 80) {
        clearInterval(iv);
        if (!ready) return;
        style();
        Promise.resolve(TZ.products({ sort: 'new', limit: 24 })).then(function (l) {
          build((l || []).filter(function (x) { return x && x.slug; }));
        }).catch(function () { });
      }
    }, 100);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
