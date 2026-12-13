/* TOP ZERO — hanger cut: one flat-lay photo (front + back side by side) -> two transparent PNGs.
   No dependencies. Runs in the browser on a canvas. */
(function (global) {
  'use strict';

  const MAX_W = 1100;      // working resolution
  const EMPTY_COL = 0.965; // a column counts as background when this share of it matches
  const CHROMA_LO = 7;     // alpha ramp start (chroma distance from background)
  const CHROMA_HI = 26;    // alpha ramp end

  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('مش قادر أقرا الصورة')); };
      img.src = url;
    });
  }

  function drawTo(img, maxW) {
    const scale = Math.min(1, maxW / img.naturalWidth);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  /* background colour: average of the four corner patches */
  function sampleBackground(data, w, h) {
    const patch = Math.max(3, Math.round(Math.min(w, h) * 0.02));
    let r = 0, g = 0, b = 0, n = 0;
    const corners = [[0, 0], [w - patch, 0], [0, h - patch], [w - patch, h - patch]];
    for (const [cx, cy] of corners) {
      for (let y = cy; y < cy + patch; y++) {
        for (let x = cx; x < cx + patch; x++) {
          const i = (y * w + x) * 4;
          r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
        }
      }
    }
    return { r: r / n, g: g / n, b: b / n };
  }

  function chroma(data, i, bg) {
    return Math.abs((data[i] - data[i + 2]) - (bg.r - bg.b)) +
           Math.abs((data[i] - data[i + 1]) - (bg.r - bg.g));
  }

  /* widest empty vertical gutter that does not touch the photo edge and sits near the middle */
  function findSplit(data, w, h, bg) {
    const step = h > 700 ? 2 : 1;
    const rows = Math.ceil(h / step);
    const empty = new Uint8Array(w);
    for (let x = 0; x < w; x++) {
      let count = 0;
      for (let y = 0; y < h; y += step) {
        const i = (y * w + x) * 4;
        if (chroma(data, i, bg) < CHROMA_LO) count++;
      }
      empty[x] = count / rows >= EMPTY_COL ? 1 : 0;
    }
    const runs = [];
    let start = -1;
    for (let x = 0; x <= w; x++) {
      const on = x < w && empty[x];
      if (on && start < 0) start = x;
      if (!on && start >= 0) { runs.push({ s: start, e: x - 1 }); start = -1; }
    }
    const minRun = Math.max(2, Math.round(w * 0.004));
    const usable = runs.filter(r => r.s > 0 && r.e < w - 1 &&
      (r.s + r.e) / 2 > w * 0.25 && (r.s + r.e) / 2 < w * 0.75 &&
      (r.e - r.s + 1) >= minRun);
    if (!usable.length) return { x: Math.round(w / 2), approximate: true, gutter: 0 };
    usable.sort((a, b) => (b.e - b.s) - (a.e - a.s));
    const best = usable[0];
    return { x: Math.round((best.s + best.e) / 2), approximate: false, gutter: best.e - best.s + 1 };
  }

  /* one side -> transparent canvas cropped to the garment */
  function cutSide(data, w, h, x0, x1, bg) {
    const W = x1 - x0;
    const alpha = new Float32Array(W * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * w + x0 + x) * 4;
        alpha[y * W + x] = clamp((chroma(data, i, bg) - CHROMA_LO) / (CHROMA_HI - CHROMA_LO), 0, 1);
      }
    }
    /* flood the outside from the border; whatever is enclosed is inside the garment */
    const outside = new Uint8Array(W * h);
    const stack = [];
    const push = (x, y) => {
      if (x < 0 || y < 0 || x >= W || y >= h) return;
      const p = y * W + x;
      if (outside[p] || alpha[p] > 0.5) return;
      outside[p] = 1; stack.push(p);
    };
    for (let x = 0; x < W; x++) { push(x, 0); push(x, h - 1); }
    for (let y = 0; y < h; y++) { push(0, y); push(W - 1, y); }
    while (stack.length) {
      const p = stack.pop();
      const x = p % W, y = (p - x) / W;
      push(x - 1, y); push(x + 1, y); push(x, y - 1); push(x, y + 1);
    }
    /* build the RGBA canvas */
    const out = document.createElement('canvas');
    out.width = W; out.height = h;
    const octx = out.getContext('2d');
    const img = octx.createImageData(W, h);
   No dependencies. Runs in the browser on a canvas. */
(function (global) {
  'use strict';

  const MAX_W = 1100;      // working resolution
  const EMPTY_COL = 0.965; // a column counts as background when this share of it matches
  const CHROMA_LO = 7;     // alpha ramp start (chroma distance from background)
  const CHROMA_HI = 26;    // alpha ramp end

  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('مش قادر أقرا الصورة')); };
      img.src = url;
    });
  }

  function drawTo(img, maxW) {
    const scale = Math.min(1, maxW / img.naturalWidth);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  /* background colour: average of the four corner patches */
  function sampleBackground(data, w, h) {
    const patch = Math.max(3, Math.round(Math.min(w, h) * 0.02));
    let r = 0, g = 0, b = 0, n = 0;
    const corners = [[0, 0], [w - patch, 0], [0, h - patch], [w - patch, h - patch]];
    for (const [cx, cy] of corners) {
      for (let y = cy; y < cy + patch; y++) {
        for (let x = cx; x < cx + patch; x++) {
          const i = (y * w + x) * 4;
          r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
        }
      }
    }
    return { r: r / n, g: g / n, b: b / n };
  }

  function chroma(data, i, bg) {
    return Math.abs((data[i] - data[i + 2]) - (bg.r - bg.b)) +
           Math.abs((data[i] - data[i + 1]) - (bg.r - bg.g));
  }

  /* widest empty vertical gutter that does not touch the photo edge and sits near the middle */
  function findSplit(data, w, h, bg) {
    const step = h > 700 ? 2 : 1;
    const rows = Math.ceil(h / step);
    const empty = new Uint8Array(w);
    for (let x = 0; x < w; x++) {
      let count = 0;
      for (let y = 0; y < h; y += step) {
        const i = (y * w + x) * 4;
        if (chroma(data, i, bg) < CHROMA_LO) count++;
      }
      empty[x] = count / rows >= EMPTY_COL ? 1 : 0;
    }
    const runs = [];
    let start = -1;
    for (let x = 0; x <= w; x++) {
      const on = x < w && empty[x];
      if (on && start < 0) start = x;
      if (!on && start >= 0) { runs.push({ s: start, e: x - 1 }); start = -1; }
    }
    const minRun = Math.max(2, Math.round(w * 0.004));
    const usable = runs.filter(r => r.s > 0 && r.e < w - 1 &&
      (r.s + r.e) / 2 > w * 0.25 && (r.s + r.e) / 2 < w * 0.75 &&
      (r.e - r.s + 1) >= minRun);
    if (!usable.length) return { x: Math.round(w / 2), approximate: true, gutter: 0 };
    usable.sort((a, b) => (b.e - b.s) - (a.e - a.s));
    const best = usable[0];
    return { x: Math.round((best.s + best.e) / 2), approximate: false, gutter: best.e - best.s + 1 };
  }

  /* one side -> transparent canvas cropped to the garment */
  function cutSide(data, w, h, x0, x1, bg) {
    const W = x1 - x0;
    const alpha = new Float32Array(W * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * w + x0 + x) * 4;
        alpha[y * W + x] = clamp((chroma(data, i, bg) - CHROMA_LO) / (CHROMA_HI - CHROMA_LO), 0, 1);
      }
    }
    /* flood the outside from the border; whatever is enclosed is inside the garment */
    const outside = new Uint8Array(W * h);
    const stack = [];
    const push = (x, y) => {
      if (x < 0 || y < 0 || x >= W || y >= h) return;
      const p = y * W + x;
      if (outside[p] || alpha[p] > 0.5) return;
      outside[p] = 1; stack.push(p);
    };
    for (let x = 0; x < W; x++) { push(x, 0); push(x, h - 1); }
    for (let y = 0; y < h; y++) { push(0, y); push(W - 1, y); }
    while (stack.length) {
      const p = stack.pop();
      const x = p % W, y = (p - x) / W;
      push(x - 1, y); push(x + 1, y); push(x, y - 1); push(x, y + 1);
    }
    /* build the RGBA canvas */
    const out = document.createElement('canvas');
    out.width = W; out.height = h;
    const octx = out.getContext('2d');
    const img = octx.createImageData(W, h);
    const o = img.data;
    let minX = W, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < W; x++) {
        const p = y * W + x;
        const i = (y * w + x0 + x) * 4;
        let a = alpha[p];
        if (!outside[p] && a > 0.2) a = 1;          // enclosed background = inside the garment
        if (a <= 0.02) { o[p * 4 + 3] = 0; continue; }
        const inv = 1 - a;
        const k = Math.max(a, 0.15);
        o[p * 4] = clamp((data[i] - inv * bg.r) / k, 0, 255);
        o[p * 4 + 1] = clamp((data[i + 1] - inv * bg.g) / k, 0, 255);
        o[p * 4 + 2] = clamp((data[i + 2] - inv * bg.b) / k, 0, 255);
        o[p * 4 + 3] = Math.round(a * 255);
        if (a > 0.1) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    octx.putImageData(img, 0, 0);
    if (maxX < 0) return { canvas: out, empty: true };
    const pad = 2;
    minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
    maxX = Math.min(W - 1, maxX + pad); maxY = Math.min(h - 1, maxY + pad);
    const crop = document.createElement('canvas');
    crop.width = maxX - minX + 1; crop.height = maxY - minY + 1;
    crop.getContext('2d').drawImage(out, minX, minY, crop.width, crop.height, 0, 0, crop.width, crop.height);
    return { canvas: crop, empty: false };
  }

  const toBlob = canvas => new Promise(res => canvas.toBlob(b => res(b), 'image/png'));

  /* the whole job: one file -> { front, back, approximate, gutter } */
  async function splitFlatLay(file) {
    const img = await loadImage(file);
    const base = drawTo(img, MAX_W);
    const w = base.width, h = base.height;
    const data = base.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    const bg = sampleBackground(data, w, h);
    const split = findSplit(data, w, h, bg);
    const left = cutSide(data, w, h, 0, split.x, bg);
    const right = cutSide(data, w, h, split.x, w, bg);
    const result = { approximate: split.approximate, gutter: split.gutter, bg, width: w, height: h };
    if (!left.empty) {
      result.front = { canvas: left.canvas, blob: await toBlob(left.canvas), url: left.canvas.toDataURL('image/png') };
    }
    if (!right.empty) {
      result.back = { canvas: right.canvas, blob: await toBlob(right.canvas), url: right.canvas.toDataURL('image/png') };
    }
    return result;
  }

  global.HangerCut = { splitFlatLay, loadImage };
})(window);
