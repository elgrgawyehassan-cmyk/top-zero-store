/* TOP ZERO — hanger cut v2
   One flat-lay photo (front + back side by side) -> two transparent PNGs.
   Background is found by flood fill from the image border (tolerance based), not a global
   colour threshold, so it never eats into the garment. Then: small islands removed, interior
   holes filled, 1.2px feather, background colour decontaminated from the soft edge. */
(function (global) {
  'use strict';
  var MAX_W = 2600;      // working resolution: never downscale below the photo's own size
  var MIN_OUT = 1100;    // upscale each piece to at least this width
  var SHARPEN = 0.5;     // light unsharp amount
  var TOL = 15;          // colour distance that still counts as background
  var MIN_ISLAND = 0.0015;
  var FEATHER = 1.2;

  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('مش قادر أقرا الصورة')); };
      img.src = url;
    });
  }
  function toData(img, maxW) {
    var k = Math.min(1, maxW / img.width), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    var x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
    return { canvas: c, ctx: x, w: c.width, h: c.height, data: x.getImageData(0, 0, c.width, c.height) };
  }
  function borderColor(d, w, h) {
    var r = [], g = [], b = [], i, x, y, p;
    for (y = 0; y < h; y += 1) for (x = 0; x < w; x += 1) {
      if (x > 3 && x < w - 4 && y > 3 && y < h - 4) continue;
      i = (y * w + x) * 4; r.push(d[i]); g.push(d[i + 1]); b.push(d[i + 2]);
    }
    var med = function (a) { a.sort(function (q, z) { return q - z; }); return a[a.length >> 1]; };
    return [med(r), med(g), med(b)];
  }
  function label(mask, w, h) {                      // 4-neighbour connected components
    var lab = new Int32Array(w * h).fill(-1), q = new Int32Array(w * h), n = 0, i, head, tail;
    for (i = 0; i < mask.length; i++) {
      if (!mask[i] || lab[i] !== -1) continue;
      head = tail = 0; q[tail++] = i; lab[i] = n;
      while (head < tail) {
        var p = q[head++], px = p % w, py = (p / w) | 0;
        if (px > 0 && mask[p - 1] && lab[p - 1] === -1) { lab[p - 1] = n; q[tail++] = p - 1; }
        if (px < w - 1 && mask[p + 1] && lab[p + 1] === -1) { lab[p + 1] = n; q[tail++] = p + 1; }
        if (py > 0 && mask[p - w] && lab[p - w] === -1) { lab[p - w] = n; q[tail++] = p - w; }
        if (py < h - 1 && mask[p + w] && lab[p + w] === -1) { lab[p + w] = n; q[tail++] = p + w; }
      }
      n++;
    }
    return { lab: lab, n: n };
  }
  function backgroundMask(d, w, h) {
    var bg = borderColor(d, w, h), near = new Uint8Array(w * h), i, dr, dg, db, dist;
    var t1 = bg[0] - bg[1], t2 = bg[1] - bg[2];      // the background's own tint
    for (i = 0; i < w * h; i++) {
      var r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
      dr = r - bg[0]; dg = g - bg[1]; db = b - bg[2];
      dist = Math.sqrt(dr * dr + dg * dg + db * db);
      var tint = Math.abs((r - g) - t1) < 11 && Math.abs((g - b) - t2) < 11;
      near[i] = (dist < TOL && tint) ? 1 : 0;
    }
    var L = label(near, w, h), edge = {}, x, y;
    for (x = 0; x < w; x++) { if (L.lab[x] >= 0) edge[L.lab[x]] = 1; if (L.lab[(h - 1) * w + x] >= 0) edge[L.lab[(h - 1) * w + x]] = 1; }
    for (y = 0; y < h; y++) { if (L.lab[y * w] >= 0) edge[L.lab[y * w]] = 1; if (L.lab[y * w + w - 1] >= 0) edge[L.lab[y * w + w - 1]] = 1; }
    var conn = new Uint8Array(w * h);
    for (i = 0; i < w * h; i++) conn[i] = (L.lab[i] >= 0 && edge[L.lab[i]]) ? 1 : 0;
    return { conn: conn, bg: bg };
  }
  function cleanForeground(conn, w, h, d, sw, x0, bg) {
    var fg = new Uint8Array(w * h), i;
    for (i = 0; i < w * h; i++) fg[i] = conn[i] ? 0 : 1;
    var L = label(fg, w, h), sizes = new Int32Array(L.n), min = Math.max(40, MIN_ISLAND * w * h);
    for (i = 0; i < w * h; i++) if (L.lab[i] >= 0) sizes[L.lab[i]]++;
    for (i = 0; i < w * h; i++) if (L.lab[i] >= 0 && sizes[L.lab[i]] < min) fg[i] = 0;
    // fill interior holes: background components that never touch the border become garment
    var inv = new Uint8Array(w * h); for (i = 0; i < w * h; i++) inv[i] = fg[i] ? 0 : 1;
    var L2 = label(inv, w, h), touch = {}, x, y;
    for (x = 0; x < w; x++) { if (L2.lab[x] >= 0) touch[L2.lab[x]] = 1; if (L2.lab[(h - 1) * w + x] >= 0) touch[L2.lab[(h - 1) * w + x]] = 1; }
    for (y = 0; y < h; y++) { if (L2.lab[y * w] >= 0) touch[L2.lab[y * w]] = 1; if (L2.lab[y * w + w - 1] >= 0) touch[L2.lab[y * w + w - 1]] = 1; }
    if (!d) { for (i = 0; i < w * h; i++) if (!fg[i] && L2.lab[i] >= 0 && !touch[L2.lab[i]]) fg[i] = 1; return fg; }
    // a hole that is still the backdrop's own colour is a gap in the garment (arm vs body), not print: leave it transparent
    var acc = {}, cnt = {};
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = y * w + x;
      if (fg[i] || L2.lab[i] < 0) continue;
      var id = L2.lab[i], si = (y * sw + (x0 + x)) * 4;
      if (!acc[id]) { acc[id] = [0, 0, 0]; cnt[id] = 0; }
      acc[id][0] += d[si]; acc[id][1] += d[si + 1]; acc[id][2] += d[si + 2]; cnt[id]++;
    }
    for (i = 0; i < w * h; i++) {
      if (fg[i] || L2.lab[i] < 0) continue;
      var k2 = L2.lab[i];
      if (touch[k2]) continue;
      var m = acc[k2], n2 = cnt[k2] || 1;
      var dr = m[0] / n2 - bg[0], dg = m[1] / n2 - bg[1], db = m[2] / n2 - bg[2];
      if (Math.sqrt(dr * dr + dg * dg + db * db) < 34) continue;
      fg[i] = 1;
    }
    return fg;
  }
  function blur(a, w, h, sigma) {
    var r = Math.max(1, Math.round(sigma * 2)), k = [], s = 0, i, x, y;
    for (i = -r; i <= r; i++) { var v = Math.exp(-(i * i) / (2 * sigma * sigma)); k.push(v); s += v; }
    for (i = 0; i < k.length; i++) k[i] /= s;
    var tmp = new Float32Array(w * h), out = new Float32Array(w * h);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var acc = 0;
      for (i = -r; i <= r; i++) { var xx = Math.min(w - 1, Math.max(0, x + i)); acc += a[y * w + xx] * k[i + r]; }
      tmp[y * w + x] = acc;
    }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var acc2 = 0;
      for (i = -r; i <= r; i++) { var yy = Math.min(h - 1, Math.max(0, y + i)); acc2 += tmp[yy * w + x] * k[i + r]; }
      out[y * w + x] = acc2;
    }
    return out;
  }
  function cutSide(src, x0, x1, bg) {
    var w = x1 - x0, h = src.h, d = src.data.data, conn = new Uint8Array(w * h), i, x, y;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) conn[y * w + x] = src.conn[y * src.w + (x0 + x)];
    var fg = cleanForeground(conn, w, h, d, src.w, x0, bg);
    var soft = blur(Float32Array.from(fg), w, h, FEATHER);
    var out = document.createElement('canvas'); out.width = w; out.height = h;
    var octx = out.getContext('2d'), img = octx.createImageData(w, h), o = img.data;
    var minX = w, maxX = -1, minY = h, maxY = -1, count = 0;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var p = y * w + x, a = Math.min(1, Math.max(0, (soft[p] - 0.18) / 0.7));
      var si = (y * src.w + (x0 + x)) * 4, di = p * 4;
      if (a > 0.02) {
        o[di] = Math.max(0, Math.min(255, (d[si] - bg[0] * (1 - a)) / Math.max(a, 0.02)));
        o[di + 1] = Math.max(0, Math.min(255, (d[si + 1] - bg[1] * (1 - a)) / Math.max(a, 0.02)));
        o[di + 2] = Math.max(0, Math.min(255, (d[si + 2] - bg[2] * (1 - a)) / Math.max(a, 0.02)));
      } else { o[di] = d[si]; o[di + 1] = d[si + 1]; o[di + 2] = d[si + 2]; }
      o[di + 3] = Math.round(a * 255);
      if (a > 0.08) { count++; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    }
    if (count < w * h * 0.02) return null;                     // nothing real on this side
    octx.putImageData(img, 0, 0);
    var cw = maxX - minX + 1, ch = maxY - minY + 1, fin = document.createElement('canvas');
    fin.width = cw; fin.height = ch;
    fin.getContext('2d').drawImage(out, -minX, -minY);
    return fin;
  }
  function findSplit(src) {
    var w = src.w, h = src.h, colbg = new Float32Array(w), x, y, best = null;
    for (x = 0; x < w; x++) { var c = 0; for (y = 0; y < h; y++) c += src.conn[y * w + x]; colbg[x] = c / h; }
    var from = Math.round(w * 0.33), to = Math.round(w * 0.67);
    for (x = from; x < to; x++) {
      if (colbg[x] > 0.985) {
        var s = x; while (x < to && colbg[x] > 0.985) x++;
        if (!best || (x - s) > (best[1] - best[0])) best = [s, x];
      }
    }
    return best && best[1] - best[0] >= 6 ? best : null;
  }
  function toBlob(c) { return new Promise(function (res) { c.toBlob(res, 'image/png'); }); }

  function upscale(c, minW) {
    var cur = c;
    while (cur.width < minW) {
      var f = Math.min(2, minW / cur.width);
      var n = document.createElement('canvas');
      n.width = Math.round(cur.width * f); n.height = Math.round(cur.height * f);
      var x = n.getContext('2d');
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      x.drawImage(cur, 0, 0, n.width, n.height);
      cur = n;
    }
    return cur;
  }

  function sharpen(c, amount) {
    if (!amount) return c;
    var ctx = c.getContext('2d');
    var im = ctx.getImageData(0, 0, c.width, c.height), d = im.data, w = c.width, h = c.height;
    var copy = new Uint8ClampedArray(d), k = amount;
    for (var y = 1; y < h - 1; y++) {
      for (var x = 1; x < w - 1; x++) {
        var i = (y * w + x) * 4;
        if (copy[i + 3] < 10) continue;
        for (var ch = 0; ch < 3; ch++) {
          var j = i + ch, center = copy[j];
          var nb = copy[j - 4] + copy[j + 4] + copy[j - w * 4] + copy[j + w * 4];
          d[j] = center + k * (4 * center - nb) / 4;
        }
      }
    }
    ctx.putImageData(im, 0, 0);
    return c;
  }

  function finish(c) { return sharpen(upscale(c, MIN_OUT), SHARPEN); }

  async function splitFlatLay(file) {
    var img = await loadImage(file), src = toData(img, MAX_W);
    var bm = backgroundMask(src.data.data, src.w, src.h);
    src.conn = bm.conn;
    var band = findSplit(src), res = { width: src.w, height: src.h, approximate: !band, gutter: band };
    var sides = band ? [[0, band[0]], [band[1], src.w]] : [[0, src.w]];
    var made = [];
    for (var i = 0; i < sides.length; i++) {
      var c = cutSide(src, sides[i][0], sides[i][1], bm.bg);
      if (c) made.push(finish(c));
    }
    if (!made.length) return res;
    if (band) { res.front = { canvas: made[0], blob: await toBlob(made[0]), url: made[0].toDataURL('image/png') };
      if (made[1]) res.back = { canvas: made[1], blob: await toBlob(made[1]), url: made[1].toDataURL('image/png') }; }
    else { res.front = { canvas: made[0], blob: await toBlob(made[0]), url: made[0].toDataURL('image/png') }; }
    return res;
  }
  global.HangerCut = { splitFlatLay: splitFlatLay, loadImage: loadImage };
})(window);
