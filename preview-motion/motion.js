(function () {
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches, q = location.search, d = document.documentElement;
  // 1) splash: once per session, skippable, ~1.4s
  var spl = document.getElementById('spl'), seen = false; try { seen = sessionStorage.getItem('tz_spl') === '1'; } catch (e) {}
  if (q.indexOf('splash=1') > -1) seen = false;
  if (RM || seen) { d.classList.add('nospl'); } else {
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
