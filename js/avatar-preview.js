/* ==========================================================================
   FashionTravelAI: the travel model
   One photo-real person per role, pictured in the same pose in every garment.
   Each garment, hairstyle, hat and shoe is its own picture layer, so any mix can
   be worn in any colour. Body build, proportions, leg length and
   height reshape the whole figure together, so clothes always follow the body.
   ========================================================================== */

(function () {
  'use strict';

  const W = 810, H = 1080, K = 1.5;                 // working picture
  const CROP = { x: 165, y: 40, w: 480, h: 1030 };  // part shown on the page
  const ASSET_VER = '88';
  const CX = 269.5 * K;

  const SKIN_SHADES = [
    { key: 'fair',     rgb: [240, 208, 188] },
    { key: 'light',    rgb: [228, 188, 162] },
    { key: 'medium',   rgb: [208, 163, 130] },
    { key: 'tan',      rgb: [184, 136, 102] },
    { key: 'bronze',   rgb: [156, 108, 77] },
    { key: 'chestnut', rgb: [124, 82, 57] },
    { key: 'espresso', rgb: [98, 63, 45] },
    { key: 'deep',     rgb: [76, 50, 38] }
  ];

  const GARMENT_COLOR_RGB = {
    red: [178, 40, 42], maroon: [104, 30, 46], burgundy: [104, 30, 46], pink: [222, 152, 172],
    orange: [208, 108, 48], yellow: [224, 184, 84], green: [50, 108, 76], olive: [98, 108, 70],
    blue: [58, 108, 168], navy: [36, 50, 80], sky_blue: [146, 192, 222], purple: [106, 72, 134],
    lavender: [184, 168, 212], brown: [112, 78, 54], beige: [214, 198, 174], white: [240, 239, 236],
    cream: [238, 231, 216], black: [40, 41, 45], grey: [140, 143, 148], gray: [140, 143, 148],
    gold: [200, 164, 84], terracotta: [178, 86, 52], ivory: [240, 234, 222], camel: [186, 144, 98],
    charcoal: [66, 70, 77], denim: [70, 96, 134], tan: [180, 134, 92]
  };

  const HAIR_COLOR_RGB = {
    black: [27, 24, 24], dark_brown: [56, 38, 29], light_brown: [118, 82, 55],
    blonde: [196, 158, 102], red: [142, 62, 36], grey: [150, 151, 154]
  };

  const SAMPLE_OUTFITS_BY_ROLE = {
    woman: [
      { id: 'w_knit', label: 'Cardigan and skirt', topSlot: 'cardigan', topColor: 'maroon', botSlot: 'skirt', botColor: 'black', hose: 'black', shoeSlot: 'loafers', shoeColor: 'black' },
      { id: 'w_dress', label: 'Midi dress', adorn: { earrings: { kind: 'drop' }, necklace: { kind: 'fine' }, watch: 'brown' }, fullSlot: 'dress', fullColor: [122, 138, 104], shoeSlot: 'heels' },
      { id: 'w_blazer', label: 'Blazer and trousers', outerSlot: 'blazer', outerColor: 'charcoal', topSlot: 'shirt', topColor: 'white', botSlot: 'trousers', botColor: 'charcoal', hose: 'black', shoeSlot: 'loafers', shoeColor: 'black' },
      { id: 'w_lehenga', label: 'Lehenga', adorn: { earrings: { kind: 'jhumka' }, necklace: { kind: 'festive' }, bangles: true }, fullSlot: 'lehenga', fullColor: 'maroon', fullColor2: 'gold' },
      { id: 'w_saree', label: 'Saree', adorn: { earrings: { kind: 'jhumka' }, necklace: { kind: 'festive' }, bangles: true }, fullSlot: 'saree', fullColor: 'terracotta', shoeSlot: 'sandals' },
      { id: 'w_coat', label: 'Winter coat', adorn: { gloves: 'black' }, outerSlot: 'coat', outerColor: 'camel', topSlot: 'sweater', topColor: 'cream', botSlot: 'trousers', botColor: 'brown', shoeSlot: 'boots' }
    ],
    man: [
      { id: 'm_everyday', label: 'T-shirt and jeans', teeColor: 'white', botSlot: 'jeans', botColor: 'denim', shoeSlot: 'sneakers' },
      { id: 'm_smart', label: 'Shirt and chinos', topSlot: 'shirt', topColor: 'sky_blue', botSlot: 'trousers', botColor: 'beige', shoeSlot: 'loafers' },
      { id: 'm_work', label: 'Blazer', outerSlot: 'blazer', outerColor: 'navy', topSlot: 'shirt', topColor: 'white', botSlot: 'trousers', botColor: 'grey', shoeSlot: 'loafers' },
      { id: 'm_kurta', label: 'Kurta', fullSlot: 'kurta_set', fullColor: 'cream', shoeSlot: 'sandals' },
      { id: 'm_rain', label: 'Rain jacket', outerSlot: 'waterproof_jacket', outerColor: [142, 160, 138], shoeColor: [52, 70, 56], botSlot: 'trousers', botColor: 'charcoal', shoeSlot: 'rainboots' },
      { id: 'm_winter', label: 'Winter coat', outerSlot: 'coat_men', outerColor: 'camel', topSlot: 'sweater', topColor: 'navy', botSlot: 'trousers', botColor: 'charcoal', shoeSlot: 'boots' }
    ]
  };

  const pixelCache = new Map();
  let activeSampleOutfit = null;
  let activeTrayRole = null;
  let renderSeq = 0;

  function loadPixels(src) {
    if (pixelCache.has(src)) return pixelCache.get(src);
    const p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = W; c.height = H;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(img, 0, 0, W, H);
        resolve(x.getImageData(0, 0, W, H).data);
      };
      img.onerror = () => { pixelCache.delete(src); reject(new Error(`Could not load ${src}`)); };
      img.src = `${src}?v=${ASSET_VER}`;
    });
    pixelCache.set(src, p);
    return p;
  }

  const statCache = new Map();
  async function loadLayer(role, folder, slug, tint) {
    if (!slug) return null;
    const src = `assets/models/${role}/${folder}/${slug}.webp`;
    const data = await loadPixels(src);
    if (!statCache.has(src)) {
      let y0 = H, y1 = 0;
      const hist = new Uint32Array(256); let n = 0;
      for (let i = 0; i < W * H; i++) {
        const a = data[i * 4 + 3];
        if (a < 8) continue;
        const y = (i / W) | 0;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
        if (a > 200) { hist[(data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114) | 0]++; n++; }
      }
      let acc = 0, med = 128;
      for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= n / 2) { med = Math.max(20, v); break; } }
      statCache.set(src, { y0, y1, med });
    }
    return Object.assign({ data, slug, tint }, statCache.get(src));
  }

  function rgbFor(key) {
    if (!key) return null;
    if (Array.isArray(key)) return key;
    return GARMENT_COLOR_RGB[String(key).toLowerCase().trim().replace(/[\s-]+/g, '_')] || (window.ColorKit && window.ColorKit.rgbOf(key)) || null;
  }

  /* ---------- The person's own garment photo ----------
     The photo is straightened into a small swatch map (across x down). The fitted
     garment supplies the shape and folds, the photo supplies the real print. */
  const photoCache = new Map();
  // One calm outline for a photographed skirt. Hands and folds in the photo must not bend its print.
  function smoothEdges(L, R, y0, y1, kind) {
    const n = y1 - y0 + 1, l = new Float32Array(n), r = new Float32Array(n);
    let a = 0, b = 1;
    for (let i = 0; i < n; i++) { if (L[y0 + i] >= 0) { a = L[y0 + i]; b = R[y0 + i]; } l[i] = a; r[i] = b; }
    if (kind === 'skirt') { // the hull of the two sides
      const hull = (v, s) => {
        const h = [];
        for (let i = 0; i < n; i++) {
          while (h.length > 1) {
            const p = h[h.length - 2], q = h[h.length - 1];
            if (((v[q] - v[p]) * (i - p) - (v[i] - v[p]) * (q - p)) * s >= 0) h.pop(); else break;
          }
          h.push(i);
        }
        for (let k = 1; k < h.length; k++) for (let i = h[k - 1]; i <= h[k]; i++) v[i] = v[h[k - 1]] + (v[h[k]] - v[h[k - 1]]) * (i - h[k - 1]) / (h[k] - h[k - 1]);
      };
      hull(l, 1); hull(r, -1);
    }
    const w = Math.max(2, Math.round(n * 0.05));
    const soft = (v) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) { const q = []; for (let k = -w; k <= w; k++) q.push(v[Math.max(0, Math.min(n - 1, i + k))]); q.sort((x, y) => x - y); let s = 0; for (let k = w >> 1; k < q.length - (w >> 1); k++) s += q[k]; o[i] = s / (q.length - 2 * (w >> 1)); } return o; };
    const l2 = soft(l), r2 = soft(r);
    for (let i = 0; i < n; i++) if (L[y0 + i] >= 0) { L[y0 + i] = l2[i]; R[y0 + i] = r2[i]; }
  }

  // Coarse to fine: each hole takes the average of the cloth around it
  function fillSoft(map, have, TW, TH) {
    const levels = [{ w: TW, h: TH, c: map, a: Float32Array.from(have) }];
    while (levels[levels.length - 1].w > 4 && levels[levels.length - 1].h > 4) {
      const p = levels[levels.length - 1], w = p.w >> 1, h = p.h >> 1, c = new Float32Array(w * h * 3), a = new Float32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let n = 0; const t = y * w + x;
        for (let k = 0; k < 4; k++) { const q = (y * 2 + (k >> 1)) * p.w + x * 2 + (k & 1), m = p.a[q]; n += m; for (let j = 0; j < 3; j++) c[t * 3 + j] += p.c[q * 3 + j] * m; }
        if (n > 0) { for (let j = 0; j < 3; j++) c[t * 3 + j] /= n; a[t] = Math.min(1, n); }
      }
      levels.push({ w, h, c, a });
    }
    for (let l = levels.length - 2; l >= 0; l--) {
      const p = levels[l], q = levels[l + 1];
      for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
        const t = y * p.w + x;
        if (p.a[t] > 0.99) continue;
        const fx = Math.max(0, Math.min(q.w - 1.001, x / 2 - 0.25)), fy = Math.max(0, Math.min(q.h - 1.001, y / 2 - 0.25)), x0 = fx | 0, y0 = fy | 0, ax = fx - x0, ay = fy - y0, s = y0 * q.w + x0;
        for (let j = 0; j < 3; j++) {
          const v = (q.c[s * 3 + j] * (1 - ax) + q.c[(s + 1) * 3 + j] * ax) * (1 - ay) + (q.c[(s + q.w) * 3 + j] * (1 - ax) + q.c[(s + q.w + 1) * 3 + j] * ax) * ay;
          p.c[t * 3 + j] = p.c[t * 3 + j] * p.a[t] + v * (1 - p.a[t]);
        }
        p.a[t] = 1;
      }
    }
    have.fill(1);
  }

  // The dupatta usually covers one side of the blouse. The free side is used for both.
  function cleanBlouse(map, have, TW, TH) {
    const half = TW >> 1, side = [0, 1].map(s => {
      const m = [0, 0, 0]; let n = 0, d = 0;
      const each = (f) => { for (let v = TH >> 2; v < TH * 0.8; v++) for (let u = 0; u < half; u++) { const t = v * TW + (s ? TW - 1 - u : u); if (have[t]) f(t * 3); } };
      each(t => { m[0] += map[t]; m[1] += map[t + 1]; m[2] += map[t + 2]; n++; });
      each(t => { d += Math.abs(map[t] - m[0] / n) + Math.abs(map[t + 1] - m[1] / n) + Math.abs(map[t + 2] - m[2] / n); });
      return n < half * TH * 0.2 ? 1e9 : d / n;
    });
    const good = side[1] < side[0] ? 1 : 0, full = [];
    for (let v = 0; v < TH; v++) {
      let n = 0;
      for (let u = 0; u < half; u++) n += have[v * TW + (good ? TW - 1 - u : u)];
      if (n > half * 0.72 && v > TH * 0.16 && v < TH * 0.8) full.push(v);
    }
    if (!full.length) return;
    const src = map.slice();
    for (let v = 0; v < TH; v++) {
      let at = full[0];
      for (const f of full) if (Math.abs(f - v) < Math.abs(at - v)) at = f;
      for (let u = 0; u < TW; u++) {
        const near = u < half ? u : TW - 1 - u, from = at * TW + (good ? TW - 1 - near : near), t = v * TW + u;
        for (let c = 0; c < 3; c++) map[t * 3 + c] = src[from * 3 + c];
        have[t] = have[from];
      }
    }
  }

  // A lehenga or saree keeps its real design, so its map is larger and is always used
  function garmentTexture(url, kind, whole) {
    const TW = whole ? 300 : 96, TH = whole ? 440 : 160;
    if (!url) return Promise.resolve(null);
    const key = `${whole ? 'set' : ''}${kind}|${url.length}|${url.slice(-60)}`;
    if (photoCache.has(key)) return photoCache.get(key);
    const p = new Promise((resolve) => {
      const img = new Image();
      img.onerror = () => resolve(null);
      img.onload = () => {
        const s = Math.min(1, (whole ? 900 : 360) / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * s)), h = Math.max(1, Math.round(img.naturalHeight * s));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(img, 0, 0, w, h);
        let d;
        try { d = x.getImageData(0, 0, w, h).data; } catch (e) { resolve(null); return; }
        const solid = new Uint8Array(w * h);
        let clear = 0;
        for (let i = 0; i < w * h; i++) {
          const q = i * 4;
          const backdrop = Math.abs(d[q] - 250) < 4 && Math.abs(d[q + 1] - 247) < 4 && Math.abs(d[q + 2] - 242) < 4;
          if (d[q + 3] > 200 && !backdrop) solid[i] = 1; else clear++;
        }
        if (clear < w * h * 0.04) { resolve(null); return; } // not a cut-out, so the garment's edges are unknown
        const L = new Float32Array(h).fill(-1), R = new Float32Array(h);
        const rows = [];
        for (let y = 0; y < h; y++) {
          let l = -1, rr = -1, n = 0;
          for (let i = 0; i < w; i++) if (solid[y * w + i]) { if (l < 0) l = i; rr = i; n++; }
          if (n > w * 0.06) { L[y] = l; R[y] = rr; rows.push(y); }
        }
        if (rows.length < 12) { resolve(null); return; }
        const y0 = rows[0], y1 = rows[rows.length - 1];
        if (kind === 'top') {
          // Body panel only: sleeves must not stretch the print sideways
          const mid = [], wid = [];
          for (let y = Math.round(y0 + (y1 - y0) * 0.5); y <= y0 + (y1 - y0) * 0.92; y++) {
            const cx = Math.round((L[y] + R[y]) / 2); let a = cx, b = cx;
            if (L[y] < 0 || !solid[y * w + cx]) continue;
            while (a > 0 && solid[y * w + a - 1]) a--;
            while (b < w - 1 && solid[y * w + b + 1]) b++;
            mid.push((a + b) / 2); wid.push(b - a);
          }
          if (mid.length) {
            const md = (v) => v.slice().sort((a, b) => a - b)[v.length >> 1];
            const cx = md(mid), hw = md(wid) / 2;
            for (let y = y0; y <= y1; y++) { L[y] = cx - hw; R[y] = cx + hw; }
          }
        }
        if (whole) smoothEdges(L, R, y0, y1, kind);
        const map = new Float32Array(TW * TH * 3), have = new Uint8Array(TW * TH);
        let sr = 0, sg = 0, sb = 0, sn = 0;
        for (let v = 0; v < TH; v++) {
          const y = Math.min(h - 1, Math.round(y0 + (y1 - y0) * (v + 0.5) / TH));
          if (L[y] < 0) continue;
          const inset = (R[y] - L[y]) * 0.03;
          for (let u = 0; u < TW; u++) {
            const xx = Math.round(L[y] + inset + (R[y] - L[y] - 2 * inset) * (u + 0.5) / TW);
            if (xx < 1 || xx >= w - 1 || !solid[y * w + xx] || !solid[y * w + xx - 1] || !solid[y * w + xx + 1]) continue;
            const q = (y * w + xx) * 4, t = v * TW + u;
            map[t * 3] = d[q]; map[t * 3 + 1] = d[q + 1]; map[t * 3 + 2] = d[q + 2]; have[t] = 1;
            sr += d[q]; sg += d[q + 1]; sb += d[q + 2]; sn++;
          }
        }
        if (sn < TW * TH * 0.25) { resolve(null); return; }
        const avg = [sr / sn, sg / sn, sb / sn];
        if (whole && kind === 'top') cleanBlouse(map, have, TW, TH);
        if (whole) {
          for (let pass = 0; pass < 3; pass++) { const h2 = have.slice(); for (let t = 0; t < TW * TH; t++) { if (!h2[t]) continue; const u = t % TW, v = (t / TW) | 0; if ((u > 0 && !h2[t - 1]) || (u < TW - 1 && !h2[t + 1]) || (v > 0 && !h2[t - TW]) || (v < TH - 1 && !h2[t + TW])) have[t] = 0; } }
          fillSoft(map, have, TW, TH);
        }
        // Places hidden in the photo (an arm, a bag) continue from the nearest cloth in the same row
        for (let v = 0; v < TH; v++) {
          for (let u = 0; u < TW; u++) {
            const t = v * TW + u;
            if (have[t]) continue;
            let s2 = -1;
            for (let k = 1; k < TW && s2 < 0; k++) {
              if (u - k >= 0 && have[t - k] === 1) s2 = t - k; else if (u + k < TW && have[t + k] === 1) s2 = t + k;
            }
            for (let c2 = 0; c2 < 3; c2++) map[t * 3 + c2] = s2 >= 0 ? map[s2 * 3 + c2] : avg[c2];
          }
        }
        // Plain cloth: light and shadow in the photo are not a print. Compare colour only,
        // and brightness changes that are sharp (stripes, checks, logos) rather than soft.
        let diffC = 0, sharp = 0, cnt = 0;
        const lumA = avg[0] * 0.3 + avg[1] * 0.59 + avg[2] * 0.11 || 1;
        for (let v = 4; v < TH - 4; v++) {
          for (let u = 6; u < TW - 6; u++) {
            const t = v * TW + u;
            if (!have[t] || !have[t + 3] || (v + 3 < TH && !have[t + 3 * TW])) continue;
            const L1 = (q) => map[q * 3] * 0.3 + map[q * 3 + 1] * 0.59 + map[q * 3 + 2] * 0.11;
            const l0 = L1(t) || 1, k0 = lumA / l0;
            diffC += (Math.abs(map[t * 3] * k0 - avg[0]) + Math.abs(map[t * 3 + 2] * k0 - avg[2])) > lumA * 0.34 && l0 > 30 ? 1 : 0;
            sharp += Math.max(Math.abs(L1(t + 3) - l0), Math.abs(L1(t + 3 * TW) - l0)) > 46 ? 1 : 0;
            cnt++;
          }
        }
        const dc = diffC / Math.max(1, cnt), sh = sharp / Math.max(1, cnt);
        const plain = !(whole && kind !== 'top') && !(sh > 0.22 || (dc > 0.3 && sh > 0.15)); // measured on real plain and printed clothes
        resolve({ TW, TH, map, avg, kind, plain, score: [diffC / Math.max(1, cnt), sharp / Math.max(1, cnt)] });
      };
      img.src = url;
    });
    photoCache.set(key, p);
    return p;
  }

  function sampleTexture(tex, x, y, box, out) {
    const TW = tex.TW, TH = tex.TH, line = Array.isArray(box) ? null : y | 0;
    const [l, r, t, b] = line === null ? box : [box.l[line] / K, box.r[line] / K, box.t, box.b];
    let uu = (x / K - l) / (r - l);
    if (uu < 0) uu = -uu; else if (uu > 1) uu = 2 - uu;
    if (uu < 0) uu = -uu; // sleeves carry on with the same cloth
    const vv = (y / K - t) / (b - t);
    const fx = Math.max(0, Math.min(TW - 1.001, uu * TW - 0.5)), fy = Math.max(0, Math.min(TH - 1.001, vv * TH - 0.5));
    const x0 = fx | 0, y0 = fy | 0, ax = fx - x0, ay = fy - y0, m = tex.map;
    const a = (y0 * TW + x0) * 3, b2 = a + 3, c = a + TW * 3, d = c + 3;
    for (let k = 0; k < 3; k++) out[k] = (m[a + k] * (1 - ax) + m[b2 + k] * ax) * (1 - ay) + (m[c + k] * (1 - ax) + m[d + k] * ax) * ay;
  }

  function lay(dest, layer, opts = {}) {
    if (!layer) return;
    const { data: s, tint, y0, y1, med } = layer;
    const ref = opts.ref || med;
    const op = opts.opacity === undefined ? 1 : opts.opacity;
    const tex = opts.tex, box = opts.box, px = [0, 0, 0];
    const pale = tint && tint[0] * 0.3 + tint[1] * 0.59 + tint[2] * 0.11 > 205;
    for (let i = y0 * W; i < (y1 + 1) * W; i++) {
      const p = i * 4;
      let a = s[p + 3];
      if (a < 4) continue;
      a = (a / 255) * op;
      let r = s[p], g = s[p + 1], b = s[p + 2];
      if (tex) {
        const l = 1 + (Math.max(0.3, Math.min(1.5, (r * 0.299 + g * 0.587 + b * 0.114) / ref)) - 1) * (opts.own ? 0.42 : 0.6); // folds, the photo has its own light too
        sampleTexture(tex, i % W, (i / W) | 0, box, px);
        r = px[0] * l; g = px[1] * l; b = px[2] * l;
      } else if (tint) {
        let l = (r * 0.299 + g * 0.587 + b * 0.114) / ref;
        const most = opts.max || 2.4;
        l = l < 0.12 ? 0.12 : (l > most ? most : l);
        if (opts.soft) l = 1 + (l - 1) * opts.soft;
        else if (pale) l = 1 + (l - 1) * 0.62; // white cloth keeps its folds without looking dirty
        r = tint[0] * l; g = tint[1] * l; b = tint[2] * l;
      }
      const da = dest[p + 3] / 255, oa = a + da * (1 - a);
      dest[p]     = (r * a + dest[p] * da * (1 - a)) / oa;
      dest[p + 1] = (g * a + dest[p + 1] * da * (1 - a)) / oa;
      dest[p + 2] = (b * a + dest[p + 2] * da * (1 - a)) / oa;
      dest[p + 3] = oa * 255;
    }
  }

  // The soft shadow a garment throws on whatever lies under it. Never on the empty background.
  function shade(dest, layer, strength, size = 7, drop = 5) {
    if (!layer) return;
    const y0 = Math.max(0, layer.y0 - size * 2), y1 = Math.min(H - 1, layer.y1 + size * 2 + drop), n = y1 - y0 + 1;
    let a = new Float32Array(n * W), b = new Float32Array(n * W);
    for (let y = y0; y <= y1; y++) { const from = y - drop; if (from >= layer.y0 && from <= layer.y1) for (let x = 0; x < W; x++) a[(y - y0) * W + x] = layer.data[(from * W + x) * 4 + 3] / 255; }
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < n; y++) { let sum = 0; for (let x = -size; x < W; x++) { if (x + size < W) sum += a[y * W + x + size]; if (x - size - 1 >= 0) sum -= a[y * W + x - size - 1]; if (x >= 0) b[y * W + x] = sum / (size * 2 + 1); } }
      for (let x = 0; x < W; x++) { let sum = 0; for (let y = -size; y < n; y++) { if (y + size < n) sum += b[(y + size) * W + x]; if (y - size - 1 >= 0) sum -= b[(y - size - 1) * W + x]; if (y >= 0) a[y * W + x] = sum / (size * 2 + 1); } }
    }
    for (let i = 0; i < a.length; i++) { const p = (i + y0 * W) * 4; if (a[i] > 0.01 && dest[p + 3] > 8) { const k = 1 - strength * a[i]; dest[p] *= k; dest[p + 1] *= k; dest[p + 2] *= k; } }
  }
  // The same cloth on the other side of the body
  function mirrored(layer, mid) {
    if (!layer) return null;
    const s = layer.data, d = new Uint8ClampedArray(s.length), two = Math.round(mid * 2);
    for (let y = layer.y0; y <= layer.y1; y++) for (let x = 0; x < W; x++) { const q = two - x; if (q < 0 || q >= W) continue; const a = (y * W + x) * 4, b = (y * W + q) * 4; d[a] = s[b]; d[a + 1] = s[b + 1]; d[a + 2] = s[b + 2]; d[a + 3] = s[b + 3]; }
    return Object.assign({}, layer, { data: d });
  }
  // A coat or blazer stands a little away from the body
  function roomier(layer, mid, by) {
    if (!layer) return null;
    const s = layer.data, d = new Uint8ClampedArray(s.length);
    for (let y = layer.y0; y <= layer.y1; y++) for (let x = 0; x < W; x++) {
      const q = mid + (x - mid) / by, q0 = Math.floor(q), f = q - q0;
      if (q0 < 0 || q0 + 1 >= W) continue;
      const o = (y * W + x) * 4, a = (y * W + q0) * 4, b = a + 4, wa = s[a + 3] * (1 - f), wb = s[b + 3] * f, w = wa + wb;
      if (w < 1) continue;
      for (let c = 0; c < 3; c++) d[o + c] = (s[a + c] * wa + s[b + c] * wb) / w;
      d[o + 3] = w;
    }
    return Object.assign({}, layer, { data: d });
  }

  // A soft wool beret, pulled to one side
  function drawBeret(g, at, mid, top, c, back) {
    const [cx, cy] = at(mid, top + 18), k = back ? -1 : 1, css = (m, a = 1) => `rgba(${c.map(v => Math.max(0, Math.min(255, v * m + (m > 1 ? 10 : 0))) | 0).join(',')},${a})`;
    g.save(); g.translate(cx, cy); g.scale(k, 1); g.rotate(-0.1);
    const body = new Path2D('M-46 15 C-70 12 -76 -8 -52 -20 C-28 -32 22 -31 42 -16 C54 -7 52 9 44 14 C20 4 -20 4 -46 15 Z');
    g.fillStyle = 'rgba(20,14,10,0.34)'; g.filter = 'blur(3px)'; g.translate(0, 4); g.fill(body); g.translate(0, -4); g.filter = 'none';
    const f = g.createRadialGradient(-14, -20, 4, -8, -4, 66);
    f.addColorStop(0, css(1.24)); f.addColorStop(0.5, css(1)); f.addColorStop(1, css(0.56)); g.fillStyle = f; g.fill(body);
    g.save(); g.clip(body); // felt: faint short hairs, and one soft fold
    for (let i = 0; i < 620; i++) { const a = (i * 137.5) % 360, q = Math.sqrt(i / 620) * 72, x = Math.cos(a) * q - 10, y = Math.sin(a) * q * 0.46 - 6; g.fillStyle = i % 2 ? css(1.35, 0.13) : css(0.5, 0.13); g.fillRect(x, y, 1.6, 0.7); }
    g.strokeStyle = css(0.5, 0.4); g.lineWidth = 3; g.filter = 'blur(1.6px)'; g.beginPath(); g.moveTo(-62, 2); g.quadraticCurveTo(-30, -12, 12, -4); g.stroke(); g.filter = 'none';
    g.restore();
    g.strokeStyle = css(0.5); g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-46, 15); g.bezierCurveTo(-20, 4, 20, 4, 44, 14); g.stroke();
    g.strokeStyle = css(0.8); g.lineWidth = 2.6; g.beginPath(); g.moveTo(-8, -28); g.lineTo(-7, -34); g.stroke();
    g.restore();
  }

  /* ---------- Body shape ---------- */
  const bell = (x, m, s) => Math.exp(-0.5 * ((x - m) / s) * ((x - m) / s));
  // How much each body size changes the figure. M is the photographed person.
  const SIZE_WIDTH = { XS: -0.085, S: -0.045, M: 0, L: 0.07, XL: 0.14, '2XL': 0.21, '3XL': 0.28, '4XL': 0.35 };
  // Weight does not spread evenly: least at the head and feet, most at the waist
  const BODY_PROFILE = [[0, 0.10], [0.17, 0.12], [0.21, 0.34], [0.27, 0.55], [0.36, 0.95], [0.45, 1.15], [0.55, 1.05], [0.66, 0.95], [0.80, 0.70], [0.91, 0.30], [1, 0.25]];
  const LEG_BASE = [[0, 0], [0.55, 0.01], [0.64, 0.05], [0.88, 0.06], [0.93, 0.02], [1, 0]];
  function along(table, y) {
    for (let i = 1; i < table.length; i++) {
      if (y <= table[i][0]) return table[i - 1][1] + (table[i][1] - table[i - 1][1]) * (y - table[i - 1][0]) / (table[i][0] - table[i - 1][0]);
    }
    return table[table.length - 1][1];
  }

  // Returns [body width, arm width] for one row of the picture
  function rowScale(y, st) {
    const d = SIZE_WIDTH[st.clothingSize] || 0;
    let body = d * along(BODY_PROFILE, y) + along(LEG_BASE, y), arm = d * 0.62 * Math.min(1, along(BODY_PROFILE, y) * 1.6);
    if (st.bodyProportions === 'broader_shoulders') body += 0.10 * bell(y, 0.27, 0.05) + 0.03 * bell(y, 0.36, 0.05) - 0.02 * bell(y, 0.56, 0.06);
    else if (st.bodyProportions === 'fuller_hips') body += 0.12 * bell(y, 0.575, 0.07) - 0.02 * bell(y, 0.42, 0.04);
    else if (st.bodyProportions === 'fuller_middle') body += 0.13 * bell(y, 0.45, 0.075);
    else if (st.bodyProportions === 'straight') body += -0.045 * bell(y, 0.57, 0.08) + 0.05 * bell(y, 0.43, 0.04);
    return [1 + body, 1 + arm];
  }

  // Where the body ends and the arm begins on each row
  function armGap(role, y) {
    const a = META[role]._.arm.map(r => [r[0], (r[2] - r[1]) / 2 + 2]);
    if (y <= a[0][0]) return a[0][1];
    for (let i = 1; i < a.length; i++) if (y <= a[i][0]) return a[i - 1][1] + (a[i][1] - a[i - 1][1]) * (y - a[i - 1][0]) / (a[i][0] - a[i - 1][0]);
    return a[a.length - 1][1];
  }

  function heightScale(st) {
    const v = st.height || {};
    const cm = v.unit === 'ft' ? (Number(v.ft) * 12 + Number(v.inches || 0)) * 2.54 : Number(v.value);
    if (st.heightNotSpecified || !cm || cm < 90 || cm > 230) return 1;
    return Math.max(0.78, Math.min(1, 1 - (192 - cm) * 0.0038)); // same scale for everyone, so 150 cm looks shorter than 175 cm
  }

  function roleFor(state) {
    return state && (state.who === 'men' || (state.who === 'neutral' && state.modelChoice === 'men')) ? 'man' : 'woman';
  }

  // Pieces that exist as photographs for this person
  const META = {"woman":{"legs":[690,1026],"head/tied":[118,244],"hair/tied":[94,169],"skin/base":[194,640],"skin/tee":[194,640],"fit/tee":[243,541],"fit/shorts":[483,698],"fit/sandals_feet":[917,1029],"fit/sandals":[969,1028],"skin/offshoulder":[194,640],"fit/offshoulder":[285,531],"fit/trousers_loose":[473,974],"fit/sneakers":[969,1023],"skin/shirt":[194,639],"fit/shirt":[225,569],"fit/trousers":[498,967],"fit/loafers":[961,1028],"skin/sweater":[194,638],"fit/sweater":[242,573],"fit/skirt":[463,813],"fit/boots":[902,1029],"skin/blouse":[194,640],"fit/blouse":[246,543],"fit/palazzo":[484,967],"fit/heels_feet":[978,1027],"fit/heels":[989,1016],"skin/cardigan":[194,639],"fit/cardigan":[243,573],"skin/kurta_set":[194,639],"fit/kurta_set":[245,959],"skin/saree":[194,640],"fit/saree":[246,1030],"skin/dress":[194,640],"fit/dress":[244,805],"skin/coat":[194,636],"fit/coat_in":[261,910],"fit/coat":[221,800],"skin/waterproof_jacket":[194,639],"fit/waterproof_jacket":[216,557],"fit/rainboots":[818,1025],"skin/blazer":[194,639],"fit/blazer_in":[262,754],"fit/blazer":[228,559],"skin/tee_loose":[194,639],"fit/tee_loose":[244,569],"fit/handbag":[632,804],"skin/shirt_loose":[194,639],"fit/shirt_loose":[226,611],"extras/sunglasses":[145,177],"skin/sweater_loose":[194,639],"fit/sweater_loose":[243,582],"extras/sunhat":[78,211],"extras/glasses":[154,178],"head/braid":[119,244],"hair/braid":[94,520],"head/braid_medium":[119,244],"hair/braid_medium":[94,345],"head/coily_long":[120,241],"hair/coily_long":[76,328],"head/coily_medium":[123,243],"hair/coily_medium":[69,256],"head/coily_short":[123,244],"hair/coily_short":[75,227],"head/curly_long":[118,243],"hair/curly_long":[90,376],"head/curly_medium":[118,243],"hair/curly_medium":[89,268],"head/curly_short":[120,243],"hair/curly_short":[89,227],"head/hijab":[119,223],"hair/hijab":[110,122],"extras/hijab":[95,536],"head/ponytail":[117,244],"hair/ponytail":[75,414],"head/ponytail_curly":[118,244],"hair/ponytail_curly":[71,364],"head/straight_long":[119,244],"hair/straight_long":[94,445],"head/straight_medium":[118,243],"hair/straight_medium":[93,309],"head/straight_short":[128,243],"hair/straight_short":[92,228],"head/wavy_long":[118,243],"hair/wavy_long":[93,400],"head/wavy_medium":[119,243],"hair/wavy_medium":[89,277],"head/wavy_short":[119,243],"hair/wavy_short":[89,225],"face/indian":[129,218],"face/african":[128,217],"face/eastasian":[128,217],"face/european":[127,216],"face/mideast":[128,217],"face/latina":[128,217],"_":{"eyes":[385.9,422.6,162.2],"mouth":[404.2,196.9],"skin":[205,151,117],"arm":[[377.2,328.9,477.6],[428.1,328.9,478.6],[519.8,311.6,493.9]]},"skin/lehenga_top":[194,633],"fit/lehenga_drape":[244,901],"fit/lehenga_top":[245,419],"fit/lehenga_skirt":[419,1020],"skin/jumpsuit":[194,640],"fit/jumpsuit":[243,958],"skin/crop":[194,640],"skin/belly":[401,531],"fit/crop":[243,425],"fit/leggings":[409,920],"skin/kurti":[194,639],"fit/kurti":[244,698],"extras/beanie":[86,182],"extras/scarf":[201,515],"skin/hoodie":[194,640],"fit/hoodie":[225,572],"fit/track_pants":[488,945],"skin/open_shirt":[194,640],"fit/open_shirt_in":[260,957],"fit/open_shirt":[225,578],"skin/denim_jacket":[194,640],"fit/denim_jacket_in":[259,958],"fit/denim_jacket":[222,580],"skin/open_cardigan":[194,639],"fit/open_cardigan_in":[252,957],"fit/open_cardigan":[241,678],"fit/ethnic_jacket":[243,742],"skin/ethnic_jacket":[194,638],"fit/ethnic_jacket_in":[313,967],"skin/tank":[194,641],"fit/tank":[243,543],"skin/short_dress":[194,639],"fit/short_dress":[254,693],"fit/jeans":[405,962]},"man":{"legs":[721,1026],"head/tied":[104,231],"hair/tied":[76,151],"skin/base":[179,634],"skin/tee":[179,634],"fit/tee":[227,561],"fit/shorts":[499,733],"fit/sandals_feet":[918,1026],"fit/sandals":[969,1026],"fit/trousers_loose":[502,963],"fit/sneakers":[956,1025],"skin/shirt":[179,634],"fit/shirt":[213,570],"fit/trousers":[508,958],"fit/loafers":[954,1027],"skin/sweater":[179,634],"fit/sweater":[227,571],"fit/boots":[937,1026],"skin/kurta_set":[179,634],"fit/kurta_set":[228,962],"skin/coat_men":[179,633],"fit/coat_men_in":[246,913],"fit/coat_men":[210,779],"skin/waterproof_jacket":[179,634],"fit/waterproof_jacket":[191,576],"fit/rainboots":[813,1027],"skin/blazer":[179,634],"fit/blazer_in":[244,752],"fit/blazer":[219,571],"skin/tee_loose":[179,634],"fit/tee_loose":[228,591],"fit/handbag":[626,824],"extras/glasses":[140,160],"skin/shirt_loose":[179,634],"fit/shirt_loose":[212,633],"extras/sunglasses":[132,162],"skin/sweater_loose":[179,634],"fit/sweater_loose":[227,590],"extras/sunhat":[60,194],"extras/cap":[72,146],"head/turban":[116,250],"extras/turban":[69,174],"head/bald":[83,231],"head/beard_full":[104,231],"hair/beard_full":[163,239],"head/beard_short":[104,231],"hair/beard_short":[171,223],"head/buzz":[78,231],"hair/buzz":null,"head/coily":[107,229],"hair/coily":[56,209],"head/curly":[108,231],"hair/curly":[66,201],"head/wavy":[94,220],"hair/wavy":[57,200],"face/indian":[112,204],"face/african":[111,203],"face/eastasian":[111,203],"face/european":[110,202],"face/mideast":[111,203],"face/latina":[111,203],"_":{"eyes":[386.0,423.5,147.8],"mouth":[404.8,182.1],"skin":[196,143,115],"arm":[[366.3,290.3,520.3],[418.3,310.1,504.7],[512.0,295.5,517.1]]},"skin/kurta":[179,634],"fit/kurta":[228,761],"skin/sherwani":[179,634],"fit/sherwani":[213,960],"skin/hoodie":[179,634],"fit/hoodie":[203,572],"fit/track_pants":[508,948],"extras/beanie":[75,173],"extras/scarf":[187,507],"skin/open_shirt":[179,634],"fit/open_shirt_in":[246,956],"fit/open_shirt":[213,588],"skin/denim_jacket":[179,634],"fit/denim_jacket_in":[245,956],"fit/denim_jacket":[210,580],"fit/nehru_jacket":[222,562],"skin/tank":[179,634],"fit/tank":[227,562],"fit/jeans":[428,951]}};

  function hairPlan(role, st) {
    const type = ['wavy', 'curly', 'coily'].includes(st.hairType) ? st.hairType : 'straight';
    const len = st.hairLength || (role === 'man' ? 'short' : 'medium');
    const style = st.hairStyle || 'open';
    const have = (...names) => names.find(n => META[role][`head/${n}`]) || 'tied';
    if (role === 'man') {
      if (len === 'bald') return have('bald', 'buzz');
      if (len === 'very_short') return have('buzz');
      return type === 'straight' ? 'tied' : have(type);
    }
    if (len !== 'short') {
      if (style === 'bun') return 'tied';
      if (style === 'ponytail') return type === 'curly' || type === 'coily' ? have('ponytail_curly', 'ponytail') : have('ponytail');
      if (style === 'braid') return len === 'medium' ? have('braid_medium', 'braid') : have('braid');
    }
    return have(`${type}_${len}`, `${type}_medium`, `${type}_long`);
  }

  // Skin of one photo, moved to the chosen tone. Eyes and teeth keep their own colour.
  function toneSkin(layer, role, st, isHead) {
    const picked = SKIN_SHADES[Number(st.skinToneIndex)];
    // very fair skin still needs warmth in the light parts of a photo
    const shade = picked && { rgb: picked.key === 'fair' ? [230, 192, 168] : (picked.key === 'light' ? [221, 178, 148] : picked.rgb) };
    const s = layer.data, o = new Uint8ClampedArray(s.length), info = META[role]._;
    o.set(s);
    if (!picked) return Object.assign({}, layer, { data: o, tint: null });
    const nat = info.skin, nl = nat[0] * 0.299 + nat[1] * 0.587 + nat[2] * 0.114;
    const lighter = shade.rgb[0] > nat[0];
    const [e1, e2, ey] = info.eyes, [mx, my] = info.mouth;
    for (let i = layer.y0 * W; i < (layer.y1 + 1) * W; i++) {
      const p = i * 4;
      if (s[p + 3] < 4) continue;
      let r = s[p], g = s[p + 1], b = s[p + 2];
      let keep = 0;
      if (isHead) {
        const x = i % W, y = (i / W) | 0;
        const near = (cx, cy, rx, ry) => Math.max(0, Math.min(1, (1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2) * 3));
        const spot = Math.max(near(e1, ey, 15, 8), near(e2, ey, 15, 8), near(mx, my, 19, 7));
        if (spot > 0) keep = spot * Math.max(0, Math.min(1, (52 - (r - b)) / 26));
      }
      const l = (r * 0.299 + g * 0.587 + b * 0.114) / nl;
      const c = Math.pow(Math.max(0.05, l), lighter ? 0.8 : 0.94) / Math.max(0.05, l);
      let R = r * 0.6 + nat[0] * l * 0.4, G = g * 0.6 + nat[1] * l * 0.4, B = b * 0.6 + nat[2] * l * 0.4;
      R *= shade.rgb[0] / nat[0] * c; G *= shade.rgb[1] / nat[1] * c; B *= shade.rgb[2] / nat[2] * c;
      if (R > 226) R = 226 + (R - 226) * 0.4;
      if (G > 192) G = 192 + (G - 192) * 0.42;
      if (B > 170) B = 170 + (B - 170) * 0.42;
      o[p] = R + (r - R) * keep; o[p + 1] = G + (g - G) * keep; o[p + 2] = B + (b - B) * keep;
    }
    return Object.assign({}, layer, { data: o, tint: null });
  }

  // A shirt under a sweater: only its collar and hem peep out
  function hemOf(shirt, top, mid) {
    let end = top.y1; // the body of the sweater, its sleeves hang lower
    const cloth = (y) => { let n = 0; for (let x = Math.round(mid) - 50; x <= mid + 50; x++) if (top.data[(y * W + x) * 4 + 3] > 200) n++; return n > 50; };
    while (end > top.y0 && !cloth(end)) end--;
    const y1 = end + 11;
    const on = (x) => top.data[((end - 6) * W + x) * 4 + 3] > 200;
    return trimmed(shirt, (x, y) => (y < shirt.y0 + 74 && Math.abs(x - mid) < 62) || (y > end - 40 && y < y1 - Math.abs(x - mid) * 0.03 && on(x) && Math.abs(x - mid) < 96) ? 1 : 0);
  }
  // Copy of a layer that only shows where `show(x, y, alpha)` allows it
  function trimmed(layer, show) {
    if (!layer) return null;
    const d = new Uint8ClampedArray(layer.data);
    for (let i = layer.y0 * W; i < (layer.y1 + 1) * W; i++) {
      const p = i * 4 + 3;
      if (d[p]) d[p] *= show(i % W, (i / W) | 0);
    }
    return Object.assign({}, layer, { data: d });
  }

  // Hairline gaps where two photographed pieces meet are closed with the cloth beside them
  function closeSeams(d, mid, handRow) {
    const solid = (i) => d[i * 4 + 3] > 246;
    const fill = (i, a, b, t) => {
      const p = i * 4, k = d[p + 3] / 255;
      for (let c = 0; c < 3; c++) { const v = d[a * 4 + c] * (1 - t) + d[b * 4 + c] * t; d[p + c] = d[p + c] * k + v * (1 - k); }
      d[p + 3] = 255;
    };
    const run = (count, at, limit) => {
      let last = -1;
      for (let k = 0; k < count; k++) {
        if (!solid(at(k))) continue;
        const n = k - last - 1;
        if (last >= 0 && n > 0 && n <= limit(k)) for (let j = 1; j <= n; j++) fill(at(last + j), at(Math.max(0, last - 1)), at(Math.min(count - 1, k + 1)), limit(k) > 6 ? (at(k) % W > mid ? 0 : 1) : j / (n + 1));
        last = k;
      }
    };
    for (let y = 230; y < 1000; y++) {
      const hand = y > handRow + (handRow < 500 ? 16 : 45) && y < handRow + 142;
      run(W, (x) => y * W + x, (x) => (hand && Math.abs(x - mid) > 58 ? 17 : (y > handRow + 60 && Math.abs(x - mid) < 30 ? 5 : 6)));
    }
    for (let x = 200; x < 610; x++) run(1000, (y) => y * W + x, () => 6);
  }

  // Left and right edge of a garment on every row, so a photographed skirt follows this skirt exactly
  function outline(layer, slug) {
    const l = new Float32Array(H), r = new Float32Array(H);
    let a = CX - 60, b = CX + 60;
    for (let y = layer.y0; y <= layer.y1; y++) {
      let x0 = -1, x1 = -1;
      for (let x = 0; x < W; x++) if (layer.data[(y * W + x) * 4 + 3] > 128) { if (x0 < 0) x0 = x; x1 = x; }
      if (x0 >= 0) { a = x0; b = slug === 'saree' ? Math.min(x1, y < 330 ? 524 : (y > 460 ? 482 : 524 - (y - 330) * 0.323)) : x1; }
      if (b - a < 20) b = a + 20;
      l[y] = a; r[y] = b;
    }
    const calm = (v) => {
      const o = new Float32Array(H);
      for (let y = layer.y0; y <= layer.y1; y++) { const q = []; for (let k = -16; k <= 16; k++) q.push(v[Math.max(layer.y0, Math.min(layer.y1, y + k))]); q.sort((m, n) => m - n); let s = 0; for (let k = 8; k < 25; k++) s += q[k]; o[y] = s / 17; }
      return o;
    };
    return { l: calm(l), r: calm(r), t: layer.y0 / K, b: layer.y1 / K };
  }

  /* ---------- Jewellery, watches and gloves: drawn on, so they stay sharp when you look closer ---------- */
  const LOBES = { woman: [[363.5, 191], [443.5, 191]], man: [[362, 181], [443, 181]] };
  const METAL = { gold: [[255, 236, 168], [212, 164, 62], [132, 90, 22]], silver: [[250, 251, 253], [186, 190, 197], [104, 109, 118]], platinum: [[255, 255, 255], [212, 215, 220], [132, 137, 146]] };
  const metalOf = (c) => METAL[['grey', 'gray', 'silver', 'white'].includes(c) ? 'silver' : (c === 'platinum' ? c : 'gold')];
  const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  function bead(g, x, y, r, m) {
    const q = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    q.addColorStop(0, css(m[0])); q.addColorStop(0.55, css(m[1])); q.addColorStop(1, css(m[2]));
    g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  function drawEarrings(g, lobes, kind, m, at) {
    lobes.forEach(([lx, ly]) => {
      const [x, y] = at(lx, ly);
      bead(g, x, y, kind === 'jhumka' ? 3.6 : 2.9, m);
      if (kind === 'stud') return;
      const top = y + 5;
      if (kind === 'hoop') { // a slim ring, seen a little from the side
        const q = g.createLinearGradient(x - 5, y, x + 5, y + 13); q.addColorStop(0, css(m[0])); q.addColorStop(0.5, css(m[1])); q.addColorStop(1, css(m[2]));
        g.strokeStyle = 'rgba(30,16,8,0.25)'; g.lineWidth = 2.3; g.beginPath(); g.ellipse(x, y + 7.6, 4.9, 6.6, 0, 0, 7); g.stroke();
        g.strokeStyle = q; g.lineWidth = 1.7; g.beginPath(); g.ellipse(x, y + 7, 4.9, 6.6, 0, 0, 7); g.stroke();
        return;
      }
      if (kind === 'drop') { bead(g, x, y + 6.5, 1.6, m); bead(g, x, y + 11, 3, m); return; }
      const q = g.createLinearGradient(x - 6.5, 0, x + 6.5, 0);
      q.addColorStop(0, css(m[2])); q.addColorStop(0.35, css(m[0])); q.addColorStop(0.65, css(m[1])); q.addColorStop(1, css(m[2]));
      g.fillStyle = q;
      g.beginPath(); g.moveTo(x - 1.2, top - 2); g.bezierCurveTo(x - 5.5, top + 1, x - 6.3, top + 5, x - 6.6, top + 9); g.quadraticCurveTo(x, top + 11.5, x + 6.6, top + 9); g.bezierCurveTo(x + 6.3, top + 5, x + 5.5, top + 1, x + 1.2, top - 2); g.fill();
      g.strokeStyle = css(m[2], 0.7); g.lineWidth = 0.6; g.beginPath(); g.moveTo(x - 5.9, top + 5.5); g.quadraticCurveTo(x, top + 7.8, x + 5.9, top + 5.5); g.stroke();
      for (let k = -2; k <= 2; k++) bead(g, x + k * 2.7, top + 12 - Math.abs(k) * 0.6, 1.15, m);
      bead(g, x, top + 14.6, 1.7, [[255, 252, 244], [236, 226, 208], [170, 156, 134]]);
    });
  }
  function drawNecklace(g, mid, y0, half, drop, kind, m, at) {
    const row = (extra, narrow) => { const pts = []; for (let k = 0; k <= 28; k++) { const u = k / 28 * 2 - 1; pts.push(at(mid + u * (half - narrow) * (1 + 0.12 * (1 - u * u)), y0 + (drop + extra) * (1 - Math.pow(Math.abs(u), 2.1)))); } return pts; };
    const line = (pts, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); };
    if (kind === 'fine') {
      const pts = row(0, 0), low = pts[14];
      line(pts.map(q => [q[0], q[1] + 1]), 1.5, 'rgba(40,20,8,0.28)'); line(pts, 1.15, css(m[1])); line(pts, 0.45, css(m[0]));
      bead(g, low[0], low[1] + 3.6, 3.1, m);
      return;
    }
    line(row(1.5, 0).map(q => [q[0], q[1] + 2]), 6, 'rgba(40,20,8,0.22)');
    [[0, 4, 1.5], [5, 1, 1.9], [10.5, -2, 2.3]].forEach(([e, n, s]) => { const pts = row(e, n); line(pts, s * 0.9, css(m[2])); pts.forEach((q, i) => { if (s < 2 || i % 2 === 0) bead(g, q[0], q[1], s, m); }); });
    row(14.5, -3).forEach((q, i) => { if (i > 3 && i < 25 && i % 3 === 2) { bead(g, q[0], q[1], 2.6, m); bead(g, q[0], q[1], 1.3, [[236, 90, 96], [168, 26, 44], [92, 10, 22]]); bead(g, q[0], q[1] + 3.8, 1.2, [[255, 252, 244], [236, 226, 208], [170, 156, 134]]); } });
  }
  function acrossArm(g, w, at, y, lift) { // one line round the arm, bending towards you
    const a = at(w.x0(y) - 0.8, y), b = at(w.x1(y) + 0.8, y);
    g.beginPath(); g.moveTo(a[0], a[1] - lift); g.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + lift * 1.6, b[0], b[1] - lift);
    return [a, b];
  }
  function drawWatch(g, w, at, strap, m) {
    const y = w.y + 3, [a, b] = acrossArm(g, w, at, y, 1.2), wide = b[0] - a[0];
    g.lineCap = 'butt';
    const q = g.createLinearGradient(a[0], 0, b[0], 0), dark = strap.map(v => v * 0.5), pale = strap.map(v => Math.min(255, v * 1.25 + 14));
    q.addColorStop(0, css(dark)); q.addColorStop(0.45, css(pale)); q.addColorStop(1, css(dark));
    g.strokeStyle = 'rgba(30,16,8,0.25)'; g.lineWidth = 10.5; g.stroke(); g.strokeStyle = q; g.lineWidth = 8.6; g.stroke();
    const x = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, r = Math.min(9.5, wide * 0.36);
    bead(g, x, cy, r, m);
    const f = g.createLinearGradient(x - r, cy - r, x + r, cy + r); f.addColorStop(0, '#FFFFFF'); f.addColorStop(1, '#E4DED2');
    g.fillStyle = f; g.beginPath(); g.arc(x, cy, r * 0.76, 0, 7); g.fill();
    g.strokeStyle = '#2A2521'; g.lineCap = 'round'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(x, cy - r * 0.5); g.lineTo(x, cy); g.lineTo(x + r * 0.36, cy + r * 0.22); g.stroke();
    g.fillStyle = '#6B635A'; for (let k = 0; k < 12; k++) g.fillRect(x + Math.cos(k * Math.PI / 6) * r * 0.64 - 0.3, cy + Math.sin(k * Math.PI / 6) * r * 0.64 - 0.3, 0.6, 0.6);
  }
  function drawBangles(g, w, at, m, slim) { // five with red between for Indian clothes, one slim bracelet for the others
    for (let k = 0; k < (slim ? 1 : 5); k++) {
      const c = k === 1 || k === 3 ? [[236, 120, 128], [160, 30, 52], [90, 12, 28]] : m, [a, b] = acrossArm(g, w, at, w.y + 4 - k * 4.2, 1.6);
      const q = g.createLinearGradient(a[0], 0, b[0], 0); q.addColorStop(0, css(c[2])); q.addColorStop(0.3, css(c[0])); q.addColorStop(0.55, css(c[1])); q.addColorStop(1, css(c[2]));
      g.lineCap = 'round'; g.strokeStyle = 'rgba(40,20,8,0.3)'; g.lineWidth = 3.4; g.stroke(); g.strokeStyle = q; g.lineWidth = 2.5; g.stroke();
    }
  }
  // Where the bare wrist starts on each side, below the sleeve if there is one
  function wristOf(skin, role, side) {
    const arms = META[role]._.arm, inner = arms[2][side === 'left' ? 1 : 2], on = (x, y) => skin.data[(y * W + x) * 4 + 3] > 170;
    const run = (y) => {
      let x = Math.round(inner), n = 0;
      const step = side === 'left' ? -1 : 1;
      while (!on(x, y) && n++ < 26) x += step;
      if (!on(x, y)) return null;
      let a = x, b = x;
      while (on(a - 1, y)) a--;
      while (on(b + 1, y)) b++;
      return b - a > 15 && b - a < 70 ? [a, b] : null;
    };
    for (let y = 508; y < 590; y++) {
      const top = run(y), low = run(y + 8);
      if (!top || !low) continue;
      const edge = (k) => (v) => top[k] + (low[k] - top[k]) * (v - y) / 8;
      return { y: y + 4, x0: edge(0), x1: edge(1) };
    }
    return null;
  }

  /* ---------- The same person from behind ---------- */
  // Openings, buttons and the neckline are at the front: behind, the cloth simply carries on in soft folds
  const grain = (x, y) => { const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return n - Math.floor(n) - 0.5; };
  function closeBack(d, layer, mid, role, neck, until, skip) {
    const on = (x, y) => layer.data[(y * W + x) * 4 + 3] > 200, last = Math.min(layer.y1, until), shades = [];
    const hid = (x, y) => skip && skip.data[(y * W + x) * 4 + 3] > 60, wide = (y) => Math.min(armGap(role, Math.max(y, 380)) - 7, 96);
    for (let y = Math.max(layer.y0, neck) + 12; y <= last; y += 3) for (let k = 0; k < 40; k += 3) for (const s of [-1, 1]) {
      const x = Math.round(mid + s * (wide(y) - k)), q = (y * W + x) * 4;
      if (on(x, y) && !hid(x, y)) shades.push([d[q] * 0.3 + d[q + 1] * 0.59 + d[q + 2] * 0.11, d[q], d[q + 1], d[q + 2]]);
    }
    if (shades.length < 20) return;
    shades.sort((m, n) => m[0] - n[0]);
    const pick = shades.slice(shades.length * 0.5 | 0, shades.length * 0.8 | 0), c = [1, 2, 3].map(k => pick.reduce((s, v) => s + v[k], 0) / pick.length); // the cloth in the light, not its shadows
    for (let y = Math.max(layer.y0, neck - 2); y <= last; y++) {
      let a = Math.round(mid - wide(y)), b = Math.round(mid + wide(y));
      while (a < mid && !on(a, y)) a++;
      while (b > mid && !on(b, y)) b--;
      if (a >= mid && b <= mid) continue;
      if (a >= mid) a = Math.round(2 * mid - b);
      if (b <= mid) b = Math.round(2 * mid - a);
      const half = (b - a) / 2, centre = (a + b) / 2, down = (y - neck) / 330;
      for (let x = a; x <= b; x++) {
        const u = (x - centre) / half, start = neck + 7 * (1 - Math.min(1, Math.abs(x - mid) / 40));
        if (y < start - 1 || hid(x, y)) continue;
        const fold = 0.05 * Math.sin(u * 5 + down * 3) * Math.min(1, down * 2) - 0.06 * Math.exp(-u * u * 60) * Math.min(1, down * 3) + grain(x, y) * 0.035;
        const l = 1 + fold - 0.05 * u * u, soft = on(x, y) ? 13 : 1.5, k = Math.min(1, (half - Math.abs(x - centre)) / soft, (y - start + 1) / 2, (last - y + 1) / 2), p = (y * W + x) * 4;
        for (let v = 0; v < 3; v++) d[p + v] = d[p + v] * (1 - k) + c[v] * l * k;
        d[p + 3] = Math.max(d[p + 3], 255 * k);
      }
    }
  }
  function hairBehind(d, hair, rgb, mid, role, hidden, tied) {
    const top = role === 'woman' ? 108 : 94, low = role === 'woman' ? 212 : 194, cy = (top + low) / 2 - 8, end = hair ? hair.y1 : low, long = end > low + 25;
    const strand = (x, y) => { const w = x + 5 * Math.sin(y / 47 + x / 19); return grain(Math.round(w * 0.9), 7) * 0.13 + grain(Math.round(w * 0.31), 3) * 0.16 + Math.sin(w * 0.23) * 0.05; };
    const paint = (x, y, l, k) => {
      if (x < 0 || x >= W || y < 0 || y >= H || k <= 0 || (hidden && hidden.data[(y * W + x) * 4 + 3] > 120)) return;
      const p = (y * W + x) * 4;
      for (let c = 0; c < 3; c++) d[p + c] = d[p + c] * (1 - k) + (rgb[c] + 7) * l * k;
      d[p + 3] = Math.max(d[p + 3], 255 * k);
    };
    // The nape: plain skin where the chin was
    const skin = [0, 0, 0];
    for (let x = -12; x < 12; x++) for (let c = 0; c < 3; c++) skin[c] += d[((low + 12) * W + Math.round(mid) + x) * 4 + c] / 24;
    for (let y = low - 34; y <= low + 12; y++) for (let x = -30; x <= 30; x++) {
      const p = (y * W + Math.round(mid) + x) * 4, k = Math.min(1, (30 - Math.abs(x)) / 9, (low + 13 - y) / 8), l = 0.98 - 0.0001 * x * x;
      for (let c = 0; c < 3; c++) d[p + c] = d[p + c] * (1 - k) + skin[c] * l * k;
    }
    for (let y = hair ? hair.y0 : top; y <= Math.max(end, low); y++) {
      let a = W, b = -1;
      if (hair && y <= hair.y1 && (long || y < low - 34)) for (let x = Math.round(mid) - 130; x < mid + 130; x++) if (hair.data[(y * W + x) * 4 + 3] > 150) { if (x < a) a = x; if (x > b) b = x; }
      const v = Math.abs(y - cy) / ((low - top) / 2 + 10), round = v < 1 && y <= low && (!hair || y > hair.y0 + 16) ? 38 * Math.pow(1 - Math.pow(v, 3), 0.42) : 0;
      a = Math.min(a, mid - round); b = Math.max(b, mid + round);
      const half = Math.max(20, (b - a) / 2), centre = (a + b) / 2;
      for (let x = Math.round(a); x <= b; x++) {
        const u = (x - centre) / half, stop = long ? end - 34 * Math.abs(u) - 8 * (0.5 + grain(Math.round(x / 3), 5)) : low - 5 * grain(Math.round(x / 2), 9) - 6 * u * u;
        const shine = 0.45 * Math.exp(-Math.pow((y - top - 28 - u * u * 12) / 12, 2)) + (long ? 0.18 * Math.exp(-Math.pow((y - (low + end) / 2) / 26, 2)) : 0);
        paint(x, y, (1.05 - 0.36 * u * u + strand(x, y)) * (1 + shine), Math.min(1, (x - a + 1) / 3, (b - x + 1) / 3, (stop - y) / (long ? 9 : 6)));
      }
    }
    if (tied === 'bun') for (let y = -25; y <= 25; y++) for (let x = -25; x <= 25; x++) { const q = Math.hypot(x, y * 1.08) / 24; if (q < 1) paint(Math.round(mid + x), 158 + y, 0.72 + 0.5 * Math.exp(-((x + 7) ** 2 + (y + 9) ** 2) / 110) + 0.12 * Math.sin(Math.atan2(y, x) * 9 + q * 9) - 0.3 * q * q * q, Math.min(1, (1 - q) * 9)); }
    if (tied === 'ponytail') for (let y = 138; y <= 345; y++) { const w = 9 + 10 * Math.sin(Math.min(1, (y - 138) / 150) * 1.9) - Math.max(0, y - 300) * 0.3, cx = mid + 3 * Math.sin(y / 40); for (let x = Math.round(cx - w); x <= cx + w; x++) { const u = (x - cx) / w; paint(x, y, 1.12 - 0.45 * u * u + strand(x, y) + (y < 146 ? -0.4 : 0), Math.min(1, (1 - Math.abs(u)) * w / 2, (345 - y) / 14)); } }
  }

  // view: { scale: 1 or 2, back: true to see the person from behind, bare: no shadow on the floor }
  async function renderModelToDataUrl(state = {}, spec = {}, view = {}) {
    const role = roleFor(state), M = META[role];
    const has = (s) => Boolean(M[`fit/${s}`]);
    const slot = (s) => (s && has(s) ? s : null);
    const cut = (s, loose) => (loose && has(`${s}_loose`) ? `${s}_loose` : slot(s));
    const wanted = has(spec.fullSlot === 'lehenga' ? 'lehenga_skirt' : spec.fullSlot) ? spec.fullSlot : { lehenga: 'saree', jumpsuit: 'dress', sherwani: 'kurta_set' }[spec.fullSlot];
    const leh = wanted === 'lehenga';                          // blouse, skirt and dupatta, each with its own cloth
    const full = leh ? 'lehenga_skirt' : slot(wanted);
    // A Nehru jacket has no sleeves: it lies on top of what is worn, sleeves and all
    const vest = spec.outerSlot === 'nehru_jacket' ? slot(spec.outerSlot) : null;
    const outer = vest ? null : slot(spec.outerSlot), shoe = slot(spec.shoeSlot), bag = slot(spec.bagSlot);
    const windowed = Boolean(outer && has(`${outer}_in`));      // an open coat or blazer shows the top in its opening
    const top = full ? null : (cut(spec.topSlot, spec.topLoose) || (spec.offShoulder ? slot('offshoulder') : null) || cut('tee', spec.teeLoose));
    const bot = full ? null : (cut(spec.botSlot, spec.botLoose) || (spec.botSlot && spec.botSlot !== 'shorts' ? 'trousers' : 'shorts'));
    const isTee = !spec.topSlot || !has(spec.topSlot), isShorts = bot === 'shorts';
    const extras = String(state.extras || '').split(',').concat(spec.extras || []);
    const hat = extras.includes('hijab') && role === 'woman' ? 'hijab' : (extras.includes('turban') && role === 'man' ? 'turban' : (extras.includes('beanie') && M['extras/beanie'] ? 'beanie' : (extras.includes('cap') && role === 'man' ? 'cap' : (extras.includes('sunhat') ? 'sunhat' : null))));
    const wear = hat && M[`extras/${hat}`] ? hat : null;
    const style = wear && M[`head/${wear}`] ? wear : hairPlan(role, state);
    const glasses = ['glasses', 'sunglasses'].find(k => extras.includes(k) && M[`extras/${k}`]);
    const beard = role === 'man' && ['light', 'full'].includes(state.beard) ? `beard_${state.beard === 'full' ? 'full' : 'short'}` : null;
    const hairRgb = HAIR_COLOR_RGB[state.hairColor] || HAIR_COLOR_RGB.black;
    const hairSoft = { blonde: 0.42, grey: 0.45, light_brown: 0.55, red: 0.55 }[state.hairColor] || 0.8;

    const topRgb = isTee ? rgbFor(spec.teeColor) || rgbFor(spec.topColor) || [240, 239, 236] : rgbFor(spec.topColor);
    const botRgb = isShorts ? rgbFor(spec.shortsColor) || rgbFor(spec.botColor) || [206, 191, 168] : rgbFor(spec.botColor);
    const realDenim = bot === 'trousers_loose' && spec.botColor === 'denim';  // the photographed jeans, exactly as they are
    const fit = (s, c) => (s ? loadLayer(role, 'fit', s, c) : null);
    const skinOf = (s) => (s && M[`skin/${s}`] ? s : 'base');
    const inner = leh ? 'lehenga_top' : (full || top), setRgb = spec.setRgb || {};
    const drapeOn = (leh || spec.drapeColor) && has('lehenga_drape');
    let [legs, feet, lShoe, lBot, lTop, lFull, lOuter, lBag, sOut, sIn, head, face, lHair, lBeard, lHat, lGlasses, lBlouse, lDrape, lBelly, lScarf, lHip, lVest, lShawl, lShirt] = await Promise.all([
      loadLayer(role, '.', 'legs', null), fit(shoe && has(`${shoe}_feet`) ? `${shoe}_feet` : null, null),
      fit(shoe, shoe === 'sneakers' && (!spec.shoeColor || spec.shoeColor === 'white') ? null : rgbFor(spec.shoeColor)),
      fit(bot, realDenim ? null : botRgb), fit(top, topRgb), fit(full, leh ? setRgb.bottom || rgbFor(spec.fullColor) : rgbFor(spec.fullColor)), fit(outer, rgbFor(spec.outerColor)),
      fit(bag, rgbFor(spec.bagColor)),
      loadLayer(role, 'skin', skinOf(outer || inner), null), outer ? loadLayer(role, 'skin', skinOf(inner), null) : null,
      loadLayer(role, 'head', style, null), M[`face/${state.face || 'indian'}`] ? loadLayer(role, 'face', state.face || 'indian', null) : null, M[`hair/${style}`] ? loadLayer(role, 'hair', style, hairRgb) : null,
      beard && M[`hair/${beard}`] ? loadLayer(role, 'hair', beard, hairRgb) : null,
      wear ? loadLayer(role, 'extras', wear, (['cap', 'beanie'].includes(wear) && rgbFor(spec.hatColor)) || { hijab: [186, 160, 140], turban: [172, 82, 48], cap: [62, 78, 66], beanie: [120, 52, 56] }[wear] || null) : null,
      glasses ? loadLayer(role, 'extras', glasses, null) : null,
      leh ? fit('lehenga_top', setRgb.top || rgbFor(spec.fullColor)) : null,
      drapeOn ? fit('lehenga_drape', (leh ? setRgb.drape : null) || rgbFor(spec.drapeColor) || rgbFor(spec.fullColor2) || [214, 178, 104]) : null,
      top === 'crop' && M['skin/belly'] ? loadLayer(role, 'skin', 'belly', null) : null,
      extras.includes('scarf') && M['extras/scarf'] && wear !== 'hijab' ? loadLayer(role, 'extras', 'scarf', rgbFor(spec.scarfColor)) : null,
      role === 'woman' && bot && bot !== 'leggings' && has('leggings') ? fit('leggings', botRgb) : null, // the same cloth closes the hips and the high waist
      fit(vest, rgbFor(spec.outerColor)),
      spec.shawlColor && has('lehenga_drape') ? fit('lehenga_drape', rgbFor(spec.shawlColor)) : null,
      spec.underShirt && !full && /^sweater/.test(top || '') ? fit('shirt', rgbFor(spec.underShirt) || [240, 239, 236]) : null
    ]);
    const sets = spec.setPhotos || {};
    const [xBlouse, xSkirt, xSaree] = await Promise.all([leh ? garmentTexture(sets.top, 'top', true) : null, leh ? garmentTexture(sets.bottom || spec.fullPhoto, 'skirt', true) : null, full === 'saree' ? garmentTexture(sets.whole || spec.fullPhoto, 'full', true) : null]);
    const photos = await Promise.all([garmentTexture(spec.topPhoto, 'top'), garmentTexture(spec.botPhoto, 'bottom'), leh || full === 'saree' ? null : garmentTexture(spec.fullPhoto, 'full')]);
    const print = (t) => (t && !t.plain ? t : null);
    const xTop = print(photos[0]), xBot = print(photos[1]);
    const xFull = print(photos[2]);
    const pOuter = await garmentTexture(spec.outerPhoto, 'top'), xOuter = print(pOuter);
    if (pOuter && !xOuter) { if (lOuter) lOuter.tint = pOuter.avg; if (lVest) lVest.tint = pOuter.avg; }
    // Plain clothes: the exact shade from the photo instead of the nearest named colour
    if (photos[0] && !xTop && lTop) lTop.tint = photos[0].avg;
    if (photos[1] && !xBot && lBot) { lBot.tint = photos[1].avg; if (lHip) lHip.tint = photos[1].avg; }
    if (photos[2] && !xFull && lFull) lFull.tint = photos[2].avg;

    const mid = (M._.arm[1][2] + M._.arm[1][1]) / 2, halfW = (M._.arm[2][2] - M._.arm[2][1]) / 2 + 4;
    const panel = (y0, y1) => [(mid - halfW) / K, (mid + halfW) / K, y0 / K, y1 / K];

    if (lOuter) lOuter = roomier(lOuter, mid, 1.022);
    const figure = new Uint8ClampedArray(W * H * 4);
    // Tights cover the whole leg, socks only the ankle that shows below the trousers
    const hose = rgbFor(spec.hose), leg = (l) => (hose && l ? Object.assign({}, l, { tint: hose }) : tone(l)), legLook = hose ? { soft: 0.9, max: 1.7 } : {};
    function tone(l, isHead) { return (l ? toneSkin(l, role, state, isHead) : null); }
    const lower = lFull || lBot;
    const hem = lower.y1, start = lower.y0;
    const footLine = feet ? feet.y0 + 3 : (lShoe ? lShoe.y0 + 8 : H);
    const short = legs && full === 'short_dress';
    lay(figure, leg(trimmed(legs, (x, y) => ((short && y < legs.y0 + 16) || y > footLine + (feet ? 14 : 0) || (y < hem - 34 && y > start) ? 0 : 1))), legLook);
    if (short) { // a short hem: carry the skin up so no gap or line shows above the knees
      const up = 40, d = new Uint8ClampedArray(legs.data.length), n = legs.y0 + 15; // mirrored, so the skin meets without a line
      for (let r = 0; r <= up; r++) d.set(legs.data.subarray((n + r) * W * 4, (n + r + 1) * W * 4), (n - r) * W * 4);
      lay(figure, leg(Object.assign({}, legs, { data: d, y0: n - up, y1: n })), legLook);
    }
    if (feet) lay(figure, leg(feet), legLook);
    const overTrousers = shoe === 'rainboots' && !full;
    if (!overTrousers) lay(figure, lShoe, { max: 1.55 });
    // Under a coat nothing may stick out past its sides, only below the hem
    let left = null, right = null;
    if (outer) {
      left = new Int16Array(H).fill(W); right = new Int16Array(H).fill(-1);
      for (let y = lOuter.y0; y <= lOuter.y1; y++) for (let x = 0; x < W; x++) if (lOuter.data[(y * W + x) * 4 + 3] > 200) { if (x < left[y]) left[y] = x; right[y] = x; }
    }
    const inside = (x, y) => (y > lOuter.y1 - 8 || (y < lOuter.y0 + 30 && Math.abs(x - mid) < 60) || (x > left[y] + 2 && x < right[y] - 2) ? 1 : 0);
    // A dress that ends with the coat stays hidden; a sliver of cloth below the hem only looks like a mistake
    const cutAt = outer && lFull && ['dress', 'short_dress'].includes(full) && lFull.y1 < lOuter.y1 + 16 ? lOuter.y1 - 3 : H;
    const under = (l) => (outer && l ? trimmed(l, l === lFull ? (x, y) => (y > cutAt ? 0 : inside(x, y)) : inside) : l);
    let worn = overTrousers ? trimmed(lBot, (x, y) => (y > M['fit/rainboots'][0] + 10 ? 0 : 1)) : lBot;
    if (lBelly) lay(figure, tone(lBelly));
    if (lHip) {
      const low = bot === 'skirt' || isShorts ? 560 : 600, from = lHip.y0 + 52;
      const hip = trimmed(lHip, (x, y) => (y < from || y > low ? 0 : 1));
      lay(figure, under(hip), xBot ? { tex: xBot, box: panel(from, isShorts ? lBot.y1 : 985) } : {});
      worn = trimmed(worn, (x, y) => Math.max(0, Math.min(1, (y - lBot.y0 - 64) / 12)));
    }
    if (bot === 'leggings') worn = trimmed(worn, (x, y) => (y < lBot.y0 + 52 ? 0 : 1));
    lay(figure, under(worn), xBot ? { tex: xBot, box: panel(lBot.y0, isShorts ? lBot.y1 : 985) } : {});
    if (overTrousers) lay(figure, lShoe, { max: 1.55 });
    if (outer && windowed) lay(figure, tone(trimmed(sIn, (x, y) => (y < 360 ? inside(x, y) : 0))));
    if (!outer) lay(figure, tone(sOut));
    if (lShirt && (windowed || !outer)) lay(figure, under(hemOf(lShirt, lTop, mid)));
    if (windowed || !outer) lay(figure, under(lTop), xTop ? { tex: xTop, box: panel(lTop.y0, lTop.y1) } : {});
    if (!outer && ['kurta', 'kurti'].includes(top)) lay(figure, tone(trimmed(sOut, (x, y) => (y > 470 ? 1 : 0)))); // hands in front of a long kurta
    const cloth = xSkirt || xSaree;
    lay(figure, under(lFull), cloth ? { tex: cloth, own: true, box: outline(lFull, full) } : (xFull ? { tex: xFull, box: panel(lFull.y0, lFull.y1) } : {}));
    if (lBlouse) lay(figure, lBlouse, xBlouse ? { tex: xBlouse, own: true, box: panel(lBlouse.y0 + 14, lBlouse.y1) } : {});
    if (lDrape && !outer) {
      // Over the shoulder it lies on top, lower down it hangs in front of the body and behind the arm
      const shirt = leh ? null : (lFull || lTop), edge = new Int16Array(H).fill(-1);
      if (shirt) for (let y = shirt.y0; y <= Math.min(H - 1, 660); y++) for (let x = W - 1; x > mid; x--) if (shirt.data[(y * W + x) * 4 + 3] > 128 || (sOut && sOut.data[(y * W + x) * 4 + 3] > 128)) { edge[y] = x; break; }
      lay(figure, leh ? lDrape : trimmed(lDrape, (x, y) => (y < 262 || y > 640 || x <= CX + armGap(role, y) + 2 || x >= edge[y] ? 1 : 0)));
    }
    if (lFull && !outer) lay(figure, tone(sOut));
    if (outer) shade(figure, lOuter, 0.42);
    if (outer) { lay(figure, lOuter, xOuter ? { tex: xOuter, box: panel(lOuter.y0, lOuter.y1) } : { max: spec.outerSlot === 'denim_jacket' ? 1.45 : 2.4 }); lay(figure, tone(windowed ? trimmed(sOut, (x, y) => (y > 400 ? 1 : 0)) : sOut)); }
    if (lVest) { lay(figure, lVest, xOuter ? { tex: xOuter, box: panel(lVest.y0, lVest.y1) } : {}); lay(figure, tone(trimmed(sOut, (x, y) => (y > 500 ? 1 : 0)))); }
    // Trouser legs go on down in the opening of a long coat, in front of its dark lining
    if (outer === 'coat_men' && lBot && !view.back) lay(figure, trimmed(lBot, (x, y) => {
      const d = 23 - Math.abs(x - mid + 1); // the gap between the two front panels
      return y < 590 || y > lOuter.y1 - 32 ? 0 : Math.max(0, Math.min(1, d / 1.5)) * Math.max(0, Math.min(1, (y - 590) / 6));
    }), xBot ? { tex: xBot, box: panel(lBot.y0, 985) } : {});
    // The sleeve worn underneath shows at the wrist
    const cuff = outer && windowed && !full && /^(shirt|sweater|cardigan|blouse|hoodie)/.test(top || '') && ['coat', 'coat_men', 'blazer', 'waterproof_jacket'].includes(outer) ? (lShirt || lTop).tint || rgbFor(spec.topColor) : (lShirt && !outer ? lShirt.tint : null);
    if (cuff) ['left', 'right'].forEach(side => {
      const w = wristOf(sOut, role, side), long = lShirt && !outer ? 5 : 9;
      if (w) lay(figure, Object.assign(trimmed(sOut, (x, y) => (Math.abs(x - mid) > 50 && (side === 'left') === (x < mid) ? Math.max(0, Math.min(1, (w.y + long - y) / 2)) * (y > w.y - 14 ? 1 : 0) : 0)), { tint: cuff }), { soft: 0.5, max: 1.3 });
    });
    if (lShawl) {
      const over = mirrored(lShawl, mid), hand = (x, y) => (y > 470 ? 1 : 0);
      if (!leh && full !== 'saree') { shade(figure, lShawl, 0.34); lay(figure, lShawl); } // on its own it covers both shoulders
      shade(figure, over, 0.34); lay(figure, over); lay(figure, tone(trimmed(sOut, hand)));
    }
    closeSeams(figure, mid, M._.arm[2][0] + (role === 'man' ? 32 : 0));
    const wantsExtra = (k) => extras.includes(k), adorn = spec.adorn || {};
    const gloves = adorn.gloves && (rgbFor(adorn.gloves) || [44, 44, 48]);
    const wrist = { left: wristOf(sOut, role, 'left'), right: wristOf(sOut, role, 'right') };
    if (gloves && wrist.left && wrist.right) {
      const from = Math.min(wrist.left.y, wrist.right.y);
      lay(figure, Object.assign(trimmed(sOut, (x, y) => (Math.abs(x - mid) > 50 ? Math.max(0, Math.min(1, (y - from) / 3)) : 0)), { tint: gloves }), { soft: 0.75, max: 1.5 });
      for (let y = Math.round(from) + 3; y < 680; y++) for (const s of [-1, 1]) { // no skin shows between the fingers
        let a = -1, b = -1;
        for (let k = 50; k < 200; k++) if (sOut.data[(y * W + Math.round(mid + s * k)) * 4 + 3] > 120) { if (a < 0) a = k; b = k; }
        if (a >= 0) for (let k = a; k <= b; k++) { const p = (y * W + Math.round(mid + s * k)) * 4; if (figure[p] - figure[p + 2] > 34 && figure[p] > 90) for (let c = 0; c < 3; c++) figure[p + c] = gloves[c] * 0.6; }
      }
    }
    if (view.back) {
      const neck = (role === 'woman' ? 236 : 221) - (['shirt', 'shirt_loose', 'open_shirt', 'sherwani'].includes(outer || top || full) ? 8 : 0), body = ['dress', 'short_dress', 'saree', 'lehenga_skirt'].includes(full);
      if (leh || lBelly) for (let y = 430; y < 560; y++) for (let k = -9; k <= 9; k++) { const p = (y * W + Math.round(mid) + k) * 4, q = (y * W + Math.round(mid) + 9 + (9 + k) - 36) * 4; for (let c = 0; c < 3; c++) figure[p + c] = figure[q + c]; }
      const cloths = [[lTop, (windowed || !outer) && !xTop, 900], [lBlouse, !xBlouse, 900], [leh ? null : lFull, !cloth && !xFull, body ? 760 : 560], [lOuter, Boolean(outer) && !xOuter, 1000], [lVest, !xOuter, 900]];
      cloths.forEach(([l, on, until]) => { if (l && on) closeBack(figure, l, mid, role, neck, until, l === lBlouse || !outer ? lDrape : null); });
    }
    lay(figure, lBag);
    // Shadows of the hair on the neck belong to another photo, so the neck comes from this one
    const neckLine = role === 'woman' ? 212 : 200, skinL = M._.skin[0] * 0.299 + M._.skin[1] * 0.587 + M._.skin[2] * 0.114;
    lay(figure, tone(trimmed(head, (x, y) => {
      if (y < neckLine) return 1;
      const p = (y * W + x) * 4, l = head.data[p] * 0.299 + head.data[p + 1] * 0.587 + head.data[p + 2] * 0.114;
      return Math.max(0, Math.min(1, (l / skinL - 0.52) / 0.16)) * Math.max(0, Math.min(1, 1 - (y - neckLine) / 20));
    }), true));
    if (face && !view.back) lay(figure, tone(face, true));
    if (lBeard && !view.back) lay(figure, lBeard, { soft: hairSoft, max: 1.9, ref: Math.max(26, lBeard.med) });
    let hair = lHair;
    if (hair && wear && ['cap', 'sunhat', 'beanie'].includes(wear)) {
      // The front edge of the hat on the forehead: hair shows only below it
      let line = 0;
      for (let x = Math.round(mid) - 12; x <= mid + 12; x++) {
        let y = lHat.y0;
        while (y < lHat.y1 && lHat.data[(y * W + x) * 4 + 3] < 128) y++;
        while (y < lHat.y1 && lHat.data[(y * W + x) * 4 + 3] >= 128) y++;
        line += y / 25;
      }
      hair = trimmed(hair, (x, y) => Math.max(0, Math.min(1, (y - line + 4) / 6)));
    }
    if (wear === 'sunhat') lay(figure, lHat); // the brim goes round behind the hair
    if (hair) lay(figure, hair, { soft: hairSoft, max: 1.7, ref: Math.max(26, hair.med) });
    if (view.back && wear !== 'hijab' && style !== 'bald') hairBehind(figure, wear === 'turban' ? null : lHair, hairRgb, mid, role, lHat, wear ? '' : (style === 'tied' && role === 'woman' ? 'bun' : (/ponytail/.test(style) ? 'ponytail' : '')));
    if (wear !== 'sunhat') lay(figure, lHat);
    if (view.back && wear === 'hijab') closeBack(figure, lHat, mid, role, lHat.y0 + 4, 330, null);
    lay(figure, lScarf);
    if (!view.back) lay(figure, lGlasses);

    // Shape the whole figure
    const c1 = document.createElement('canvas');
    c1.width = W; c1.height = H;
    const g1 = c1.getContext('2d');
    g1.putImageData(new ImageData(figure, W, H), 0, 0);
    const c2 = document.createElement('canvas');
    c2.width = W; c2.height = H;
    const g2 = c2.getContext('2d');
    g2.imageSmoothingQuality = 'high';
    for (let y = 0; y < H; y++) {
      const v = (y + 0.5) / H;
      const [sb, arm] = rowScale(v, state);
      const sa = arm + (sb - arm) * Math.max(0, Math.min(1, (v - 0.594) / 0.036)); // wide skirts flow on smoothly below the hands
      if (v > 0.63) { g2.drawImage(c1, 0, y, W, 1, CX - CX * sb, y, W * sb, 1); continue; }
      // Body and arms are reshaped separately: arms move outwards instead of being stretched
      const half = armGap(roleFor(state), y);
      const l = Math.round(CX - half), rr = Math.round(CX + half), dl = CX - (CX - l) * sb, dr = CX + (rr - CX) * sb;
      g2.drawImage(c1, 0, y, l + 1, 1, dl - l * sa, y, (l + 1) * sa, 1);
      g2.drawImage(c1, rr - 1, y, W - rr + 1, 1, dr - sa, y, (W - rr + 1) * sa, 1);
      g2.drawImage(c1, l, y, rr - l, 1, dl, y, dr - dl, 1);
    }

    const out = document.createElement('canvas'), big = view.scale || 1;
    out.width = CROP.w * big; out.height = CROP.h * big;
    const g = out.getContext('2d');
    g.scale(big, big);
    g.imageSmoothingQuality = 'high';
    const floor = 1022 - CROP.y;
    const shGrad = g.createRadialGradient(0, 0, 8, 0, 0, 150);
    shGrad.addColorStop(0, 'rgba(42, 34, 24, 0.26)');
    shGrad.addColorStop(0.6, 'rgba(42, 34, 24, 0.09)');
    shGrad.addColorStop(1, 'rgba(42, 34, 24, 0)');
    g.save();
    g.translate(CROP.w / 2, floor + 4);
    g.scale(1, 0.12);
    g.fillStyle = shGrad;
    if (!view.bare) g.fillRect(-160, -160, 320, 320);
    g.restore();
    const hs = heightScale(state);
    g.translate(CROP.w / 2, floor);
    g.scale(hs, hs);
    g.drawImage(c2, -CX, -1022);

    // The same change of shape as the figure, for things drawn on top of it
    const at = (x, y) => {
      const [sb, sa] = rowScale((y + 0.5) / H, state), half = armGap(role, y), off = x - CX;
      return [Math.abs(off) > half ? Math.sign(off) * (half * sb + (Math.abs(off) - half) * sa) : off * sb, y - 1022];
    };
    if (spec.beret && !wear && role === 'woman') drawBeret(g, at, mid, lHair ? lHair.y0 : 94, rgbFor(spec.beret) || [120, 32, 40], view.back);
    const covered = ['hijab', 'beanie'].includes(wear), collar = ['blazer', 'coat', 'coat_men', 'waterproof_jacket', 'denim_jacket'].includes(outer) || ['shirt', 'shirt_loose', 'hoodie'].includes(top);
    const festive = leh || full === 'saree' || full === 'kurta_set', metal = festive || full === 'sherwani' || ['kurti', 'kurta'].includes(top) ? 'gold' : 'silver'; // gold with Indian clothes, silver with the rest
    const ears = adorn.earrings || (wantsExtra('earrings') ? { kind: festive ? 'jhumka' : 'drop' } : null);
    const neck = adorn.necklace || (wantsExtra('necklace') ? { kind: festive ? 'festive' : 'fine' } : null);
    if (ears && !covered && !(view.back && lHair && lHair.y1 > 232 && !/ponytail|braid/.test(style))) drawEarrings(g, LOBES[role], role === 'man' ? 'stud' : ears.kind, metalOf(ears.color || metal), at);
    if (neck && !view.back && wear !== 'hijab' && !lScarf && !['sherwani'].includes(full)) {
      const y0 = role === 'woman' ? 226 : 214;
      g.save();
      if (hair) { // the chain goes under the hair, so draw only between the two sides of it
        const isHair = (x, y) => hair.data[(y * W + x) * 4 + 3] > 120, l = [], r = [];
        for (let y = 190; y < 330; y += 2) {
          let a = Math.round(mid), b = a;
          while (a > mid - 90 && !isHair(a, y)) a--;
          while (b < mid + 90 && !isHair(b, y)) b++;
          l.push(at(a, y)); r.unshift(at(b, y));
        }
        g.beginPath(); l.concat(r).forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.clip();
      }
      if (collar) drawNecklace(g, mid, y0 + 16, 17, 20, 'fine', metalOf(neck.color || metal), at);
      else drawNecklace(g, mid, y0, role === 'woman' ? 27.5 : 35, neck.kind === 'fine' ? 40 : 26, neck.kind, metalOf(neck.color || metal), at);
      g.restore();
    }
    if (gloves) ['left', 'right'].forEach(s => {
      const w = wrist[s];
      if (!w) return;
      for (let k = 0; k < 5; k++) { acrossArm(g, w, at, w.y - 3 + k * 2.4, 0.8); g.lineCap = 'butt'; g.strokeStyle = css(gloves.map(v => v * (k % 2 ? 0.82 : 1.18) + 6)); g.lineWidth = 2.7; g.stroke(); }
    });
    else {
      const strap = adorn.watch || (wantsExtra('watch') ? 'brown' : '');
      if (strap && wrist.left) drawWatch(g, wrist.left, at, rgbFor(strap) || [90, 60, 40], metalOf(adorn.watchMetal || metal));
      if ((adorn.bangles || wantsExtra('bangles')) && role === 'woman' && wrist.right) drawBangles(g, wrist.right, at, metalOf((adorn.bangles && adorn.bangles.color) || metal), !festive);
    }
    return out.toDataURL('image/webp', 0.92);
  }

  function mapItemNameToSlot(name, role, kind, sub) {
    const n = `${name || ''} ${sub || ''}`.toLowerCase();
    if (kind === 'outer') { // light layers, worn open
      const M = META[role], first = (...s) => s.find(k => M[`fit/${k}`]);
      if (/shirt.*worn open|open_shirt/.test(n)) return first('open_shirt', 'waterproof_jacket');
      if (/suit jacket|tuxedo/.test(n)) return 'blazer';
      if (/cardigan/.test(n)) return first('open_cardigan', 'open_shirt', 'blazer');
      if (/ethnic/.test(n)) return first('ethnic_jacket', 'open_cardigan', 'blazer');
      if (/nehru|waistcoat/.test(n)) return first('nehru_jacket', 'blazer');
      if (/denim|overshirt|everyday jacket|\bjacket\b/.test(n) && !/waterproof|rain|hooded|shell/.test(n)) return first('denim_jacket', 'waterproof_jacket');
    }
    if (kind === 'full') {
      if (/lehenga/.test(n)) return role === 'woman' ? 'lehenga' : 'kurta_set';
      if (/saree/.test(n)) return role === 'woman' ? 'saree' : 'kurta_set';
      if (/sherwani/.test(n)) return role === 'man' ? 'sherwani' : 'kurta_set';
      if (/jumpsuit|dungaree|overall/.test(n) && role === 'woman') return 'jumpsuit';
      if (/kurta|kurti|sherwani|salwar/.test(n)) return 'kurta_set';
      if (/sleeveless|short dress|mini/.test(n) && role === 'woman' && META.woman['fit/short_dress']) return 'short_dress';
      return role === 'woman' ? 'dress' : 'kurta_set';
    }
    if (kind === 'outer') {
      if (/waterproof|rain|hooded/.test(n)) return 'waterproof_jacket';
      if (/coat|trench/.test(n)) return role === 'man' ? 'coat_men' : 'coat';
      if (/blazer|suit/.test(n)) return 'blazer';
      return 'waterproof_jacket';
    }
    if (kind === 'top') {
      if (/kurti|kurta|tunic/.test(n)) return role === 'woman' ? 'kurti' : 'kurta';
      if (/hoodie|sweatshirt/.test(n)) return 'hoodie';
      if (/crop/.test(n) && role === 'woman') return 'crop';
      if (/sleeveless|tank|camisole|vest/.test(n) && META[role]['fit/tank']) return 'tank';
      if (/cardigan/.test(n)) return role === 'woman' ? 'cardigan' : 'sweater';
      if (/sweater|knit|hoodie|roll-neck|wool|jumper|long-sleeve/.test(n)) return 'sweater';
      if (/blouse|satin|draped/.test(n) && role === 'woman') return 'blouse';
      if (/t-shirt|tshirt|tee|tank|crop|off.shoulder/.test(n)) return 'tee';
      return 'shirt';
    }
    if (kind === 'bottom') {
      if (/skirt/.test(n) && role === 'woman') return 'skirt';
      if (/palazzo|salwar/.test(n) && role === 'woman') return 'palazzo';
      if (/legging|churidar|jegging/.test(n) && role === 'woman') return 'leggings';
      if (/track|jogger|sweatpant/.test(n)) return 'track_pants';
      if (/short/.test(n)) return 'shorts';
      return 'trousers';
    }
    if (kind === 'shoes') {
      if (/waterproof|rain/.test(n)) return 'rainboots';
      if (/boot/.test(n)) return 'boots';
      if (/heel/.test(n)) return role === 'woman' ? 'heels' : 'loafers';
      if (/sandal|slide/.test(n)) return 'sandals';
      if (/loafer|formal|mojari|closed walking/.test(n)) return 'loafers';
      return 'sneakers';
    }
    return null;
  }

  function specForDay(day, role, state) {
    const spec = { extras: [] };
    if (!day) return spec;
    // Own clothes keep the cut the person gave them. Ideas follow the fit chosen in step 3.
    const looseIdeas = ['relaxed', 'oversized'].includes(state && state.fitPreference);
    const loose = (it) => it.cut === 'baggy' || (!it.isUserOwned && looseIdeas);
    const col = (it, slot) => (/jean|denim/i.test(`${it.name} ${it.subCategory || ''}`) && ['blue', 'navy'].includes(it.color) ? 'denim' : it.color);
    if (day.fullOutfit) {
      spec.fullSlot = mapItemNameToSlot(day.fullOutfit.name, role, 'full', day.fullOutfit.subCategory);
      spec.fullColor = day.fullOutfit.color;
      spec.fullPhoto = day.fullOutfit.photoUrl;
      const f = day.fullOutfit, sp = f.setPhotos || {};
      spec.fullColor2 = f.color2;
      spec.setPhotos = f.setPhotos || null;
      spec.setRgb = { top: sp.topRgb || null, bottom: sp.bottomRgb || f.rgb || null, drape: sp.drapeRgb || f.rgb2 || null };
    } else {
      if (day.top) {
        const s = mapItemNameToSlot(day.top.name, role, 'top', day.top.subCategory);
        if (s === 'tee') spec.teeColor = day.top.color; else { spec.topSlot = s; spec.topColor = day.top.color; }
        if (/off.shoulder/i.test(`${day.top.name} ${day.top.subCategory || ''}`)) spec.offShoulder = true;
        spec.teeLoose = spec.topLoose = loose(day.top);
        spec.topPhoto = day.top.photoUrl;
      }
      if (day.bottom) {
        const s = mapItemNameToSlot(day.bottom.name, role, 'bottom', day.bottom.subCategory);
        const denim = /jean/i.test(`${day.bottom.name} ${day.bottom.subCategory || ''}`) && !loose(day.bottom) && META[role]['fit/jeans'];
        if (s === 'shorts') spec.shortsColor = day.bottom.color; else { spec.botSlot = denim ? 'jeans' : s; spec.botColor = denim && day.bottom.color === 'navy' ? [44, 58, 88] : col(day.bottom); }
        spec.botLoose = loose(day.bottom);
        spec.botPhoto = day.bottom.photoUrl;
      }
    }
    const over = day.outerwear || day.layer;
    if (over && over.subCategory === 'shawl') spec.shawlColor = over.rgb || over.color;
    else if (over) {
      spec.outerSlot = mapItemNameToSlot(over.name, role, 'outer', over.subCategory);
      spec.outerColor = over.rgb || col(over);
      spec.outerPhoto = over.photoUrl;
    }
    const shoes = day.footwear || day.shoes;
    if (shoes) { spec.shoeSlot = mapItemNameToSlot(shoes.name, role, 'shoes', shoes.subCategory); spec.shoeColor = shoes.rgb || shoes.color; }
    (day.accessories || (day.accessory ? [day.accessory] : [])).forEach(it => {
      const an = `${it.name || ''} ${it.subCategory || ''}`.toLowerCase(), c = it.isUserOwned ? it.rgb || it.color : it.color;
      const adorn = spec.adorn = spec.adorn || {};
      if (/tights/.test(an)) { spec.hose = c; return; }
      if (/beret/.test(an)) { spec.beret = c; return; }
      if (/undershirt/.test(an)) { spec.underShirt = c; return; }
      if (/necklace|chain|pendant|mangalsutra/.test(an)) { adorn.necklace = { kind: /festive|set|choker|heavy/.test(an) ? 'festive' : 'fine', color: it.color }; return; }
      if (/bangle|bracelet|kada/.test(an)) { adorn.bangles = { color: it.color }; return; }
      if (/watch/.test(an)) { adorn.watch = it.color || 'brown'; return; }
      if (/glove/.test(an)) { adorn.gloves = it.color || 'black'; return; }
      if (/earring|jhumk|jewel|stud|hoop/.test(an)) { adorn.earrings = { kind: /jhumk|statement|festive/.test(an) ? 'jhumka' : (/small|stud/.test(an) ? 'stud' : (/hoop/.test(an) ? 'hoop' : 'drop')), color: it.color }; return; }
      if (/bag|tote|clutch/.test(an)) { spec.bagSlot = 'handbag'; spec.bagColor = c; }
      else if (/dupatta|stole/.test(an)) spec.drapeColor = c;
      else if (/beanie|knitted cap/.test(an)) { spec.extras.push('beanie'); spec.hatColor = c; }
      else if (/\bcap\b/.test(an) && role === 'man') { spec.extras.push('cap'); spec.hatColor = c; }
      else if (/hat|\bcap\b/.test(an)) spec.extras.push('sunhat');
      else if (/scarf|muffler/.test(an)) { spec.extras.push('scarf'); spec.scarfColor = c; }
      else if (/sunglass/.test(an)) spec.extras.push('sunglasses');
    });
    // Long trousers in cool weather: socks, not bare ankles
    if (!spec.hose && day.profile && day.profile.maxC <= 22 && day.bottom && !['shorts', 'skirt'].includes(spec.botSlot) && ['loafers', 'sneakers', 'boots'].includes(spec.shoeSlot)) spec.hose = spec.shoeSlot === 'sneakers' ? 'cream' : (/brown|tan|beige/.test(String(spec.shoeColor)) ? 'brown' : 'black');
    const tip = day.jewellery; // the pieces named in the text are worn too, so you can see them
    if (tip && tip.metal) {
      const adorn = spec.adorn = spec.adorn || {};
      if (tip.earrings && !adorn.earrings) adorn.earrings = { kind: tip.earrings, color: tip.metal };
      if (tip.necklace && !adorn.necklace) adorn.necklace = { kind: tip.necklace, color: tip.metal };
      if (tip.watch && !adorn.watch && !adorn.gloves) adorn.watch = tip.watch;
      if (tip.watch) adorn.watchMetal = tip.metal;
    }
    return spec;
  }

  /* ---------- One piece on its own, cut to its edges ---------- */
  const PIECE_KIND = { layer: 'outer', full: 'full', top: 'top', bottom: 'bottom', outerwear: 'outer', footwear: 'shoes' };
  const SMALL = {
    jewellery: '<path d="M34 30c0-8 12-8 12 0M40 30v10" stroke-width="3"/><circle cx="40" cy="54" r="13"/><path d="M29 66l4 10M40 68v12M51 66l-4 10" stroke-width="3"/><path d="M82 30c0-8 12-8 12 0M88 30v10" stroke-width="3"/><circle cx="88" cy="54" r="13"/><path d="M77 66l4 10M88 68v12M99 66l-4 10" stroke-width="3"/>',
    drops: '<path d="M34 26c0-8 12-8 12 0M40 26v24" stroke-width="3"/><circle cx="40" cy="62" r="10" fill="C"/><path d="M82 26c0-8 12-8 12 0M88 26v24" stroke-width="3"/><circle cx="88" cy="62" r="10" fill="C"/>',
    bracelet: '<ellipse cx="64" cy="64" rx="44" ry="24" stroke-width="6"/>',
    necklace: '<path d="M22 20c4 46 24 66 42 66s38-20 42-66" stroke-width="4"/><circle cx="64" cy="98" r="11" fill="C"/>',
    bangles: '<ellipse cx="64" cy="44" rx="42" ry="18"/><ellipse cx="64" cy="62" rx="42" ry="18"/><ellipse cx="64" cy="80" rx="42" ry="18"/>',
    watch: '<rect x="50" y="8" width="28" height="112" rx="8" fill="C" stroke="none"/><circle cx="64" cy="64" r="27" fill="#FBF8F2"/><path d="M64 48v16l11 7" stroke-width="3"/>',
    gloves: '<path d="M30 112V58c0-6 8-6 8 0V30c0-7 9-7 9 0v22-30c0-7 9-7 9 0v30-26c0-7 9-7 9 0v34l6-9c5-6 11-2 8 4L66 92v20z" fill="C"/>',
    tights: '<path d="M40 10h48v12l-4 84c0 6 12 6 12 12H70l-3-76h-6l-3 76H32c0-6 12-6 12-12l-4-84z" fill="C"/>',
    beret: '<path d="M18 74C8 52 34 32 66 32s52 16 46 36c-2 8-8 12-14 14-20-10-44-10-64-2-8 0-13-2-16-6z" fill="C"/><path d="M62 32l1-10"/>',
    belt: '<rect x="8" y="52" width="112" height="22" rx="5" fill="C" stroke="none"/><rect x="46" y="44" width="34" height="38" rx="5" fill="none"/>'
  };
  const pieceCache = new Map();
  function pieceThumb(item, state) {
    const role = roleFor(state), key = [role, item.name, item.subCategory, item.color, item.color2, item.cut, item.isUserOwned].join('|');
    if (!pieceCache.has(key)) { pieceCache.set(key, drawPiece(item, role, state)); pieceCache.get(key).catch(() => pieceCache.delete(key)); }
    return pieceCache.get(key);
  }
  async function drawPiece(item, role, state) {
    const M = META[role], sub = item.subCategory || '', all = `${item.name || ''} ${sub}`.toLowerCase();
    const small = /tights/.test(all) ? 'tights' : /beret/.test(all) ? 'beret' : /necklace|chain|pendant/.test(all) ? 'necklace' : /bracelet/.test(all) ? 'bracelet' : /bangle/.test(all) ? 'bangles' : /drop earring|stud|hoop/.test(all) ? 'drops' : /jhumk|earring|jewel|bangle|necklace/.test(all) ? 'jewellery' : (/watch/.test(all) ? 'watch' : (/glove/.test(all) ? 'gloves' : (/belt/.test(all) ? 'belt' : '')));
    if (small) {
      let c = rgbFor(item.color) || [150, 120, 80];
      if (Math.min(...c) > 165) c = c.map(v => v * 0.68 | 0); // pale metals need a darker line to show on the light card
      const css = `rgb(${c.join(',')})`;
      return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none" stroke="${css}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${SMALL[small].replace(/"C"/g, `"${css}"`)}</svg>`)}`;
    }
    let kind = PIECE_KIND[item.category];
    if (!kind) kind = /coat|jacket|blazer|cardigan|worn open/.test(all) ? 'outer' : (/boot|sneaker|sandal|shoe|loafer|heel/.test(all) ? 'shoes' : (/palazzo|trouser|jean|skirt|legging|short\b|pants/.test(all) ? 'bottom' : (/saree|lehenga|dress|jumpsuit|kurta set|sherwani/.test(all) ? 'full' : (/shirt|top|sweater|tee|kurt|hoodie|blouse/.test(all) ? 'top' : 'extra'))));
    const field = { full: 'fullOutfit', top: 'top', bottom: 'bottom', outer: 'outerwear', shoes: 'footwear' }[kind];
    const s = specForDay(field ? { [field]: item } : { accessories: [item] }, role, state), out = [];
    const add = async (folder, slug, tint) => { if (slug && M[`${folder}/${slug}`]) out.push(await loadLayer(role, folder, slug, tint)); };
    const loose = (slug, on) => (on && M[`fit/${slug}_loose`] ? `${slug}_loose` : slug);
    if (kind === 'full') {
      if (s.fullSlot === 'lehenga' && M['fit/lehenga_skirt']) { await add('fit', 'lehenga_skirt', s.setRgb.bottom || rgbFor(s.fullColor)); await add('fit', 'lehenga_top', s.setRgb.top || rgbFor(s.fullColor)); await add('fit', 'lehenga_drape', s.setRgb.drape || rgbFor(s.fullColor2) || [214, 178, 104]); }
      else await add('fit', s.fullSlot, rgbFor(s.fullColor));
    } else if (kind === 'top') await add('fit', s.offShoulder && M['fit/offshoulder'] ? 'offshoulder' : loose(s.topSlot || 'tee', s.topLoose), rgbFor(s.topColor || s.teeColor));
    else if (kind === 'bottom') { const slug = loose(s.botSlot || 'shorts', s.botLoose); await add('fit', slug, slug === 'trousers_loose' && s.botColor === 'denim' ? null : rgbFor(s.botColor || s.shortsColor)); } // same blue as on the model
    else if (s.shawlColor) { await add('fit', 'lehenga_drape', rgbFor(s.shawlColor)); if (out[0]) out.push(mirrored(out[0], CX)); }
    else if (kind === 'outer') await add('fit', s.outerSlot, rgbFor(s.outerColor));
    else if (kind === 'shoes') { if (['sandals', 'heels'].includes(s.shoeSlot)) { await add('fit', `${s.shoeSlot}_feet`, null); if (out[0]) out[0] = toneSkin(out[0], role, state || {}, false); } await add('fit', s.shoeSlot, s.shoeSlot === 'sneakers' && s.shoeColor === 'white' ? null : rgbFor(s.shoeColor)); }
    else {
      await add('fit', s.bagSlot, rgbFor(s.bagColor));
      if (s.drapeColor) await add('fit', 'lehenga_drape', rgbFor(s.drapeColor));
      for (const e of s.extras) await add('extras', e, ['beanie', 'cap'].includes(e) ? rgbFor(s.hatColor) : (e === 'scarf' ? rgbFor(s.scarfColor) : null));
    }
    if (!out.length) return '';
    const d = new Uint8ClampedArray(W * H * 4);
    out.forEach(l => lay(d, l));
    let x0 = W, x1 = 0, y0 = H, y1 = 0;
    for (let i = 0; i < W * H; i++) if (d[i * 4 + 3] > 60) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (kind === 'bottom') { // the plain strip above the waistband is only there to sit under a top
      const same = (y) => { let s = 0, c = 0; for (let x = x0 + 12; x < x1 - 12; x++) { const p = (y * W + x) * 4, q = p + W * 4; if (d[p + 3] > 200 && d[q + 3] > 200) { s += Math.abs(d[p] - d[q]) + Math.abs(d[p + 1] - d[q + 1]) + Math.abs(d[p + 2] - d[q + 2]); c++; } } return c > 20 && s / c < 2.4; };
      let y = y0 + 3, miss = 0, last = y0;
      while (y < y0 + 110 && miss < 4) { if (same(y)) { last = y; miss = 0; } else miss++; y++; }
      if (last > y0 + 12) { y0 = last + 2; x0 = W; x1 = 0; for (let v = y0; v <= y1; v++) for (let x = 0; x < W; x++) if (d[(v * W + x) * 4 + 3] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; } }
    }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, a = document.createElement('canvas'), b = document.createElement('canvas');
    a.width = W; a.height = H; a.getContext('2d').putImageData(new ImageData(d, W, H), 0, 0);
    const k = Math.min(1, 300 / Math.max(w, h)), pad = 6;
    b.width = Math.round(w * k) + pad * 2; b.height = Math.round(h * k) + pad * 2;
    const g = b.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(a, x0, y0, w, h, pad, pad, w * k, h * k);
    return b.toDataURL('image/webp', 0.9);
  }

  /* ---------- Step 1: try outfits on ---------- */
  function paintTray(wrap, role) {
    const list = SAMPLE_OUTFITS_BY_ROLE[role];
    wrap.innerHTML = `
      <div class="tray-head">
        <strong id="model-trying-status" role="status">${activeSampleOutfit ? activeSampleOutfit.label : 'Try a look'}</strong>
        <button type="button" class="tray-off-btn" id="tray-take-off"${activeSampleOutfit ? '' : ' hidden'}>Take it off</button>
      </div>
      <div class="sample-tray-chips doll-thumb-grid">
        ${list.map(o => `
          <button type="button" class="sample-outfit-chip doll-thumb-card${activeSampleOutfit && activeSampleOutfit.id === o.id ? ' active' : ''}" data-sample-id="${o.id}" draggable="true" aria-pressed="${Boolean(activeSampleOutfit && activeSampleOutfit.id === o.id)}">
            <img src="assets/models/${role}/looks/${o.id}.webp?v=${ASSET_VER}" alt="" class="doll-thumb-img" loading="lazy" draggable="false">
            <span class="doll-thumb-name">${o.label}</span>
          </button>`).join('')}
      </div>`;
    wrap.querySelectorAll('.sample-outfit-chip').forEach(chip => {
      const id = chip.getAttribute('data-sample-id');
      chip.addEventListener('click', () => wearSample(activeSampleOutfit && activeSampleOutfit.id === id ? null : id));
      chip.addEventListener('dragstart', (e) => { if (e.dataTransfer) e.dataTransfer.setData('text/plain', id); });
    });
    wrap.querySelector('#tray-take-off').addEventListener('click', () => wearSample(null));
  }

  function wearSample(id) {
    const st = window.PlannerState || {};
    const role = roleFor(st);
    activeSampleOutfit = SAMPLE_OUTFITS_BY_ROLE[role].find(o => o.id === id) || null;
    activeTrayRole = null;
    renderProfileAvatar(st);
  }

  function renderSampleOutfitTray(stage, state) {
    const role = roleFor(state);
    stage.classList.add('model-stage-circle');
    let wrap = document.getElementById('model-sample-clothes-tray');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'model-sample-clothes-tray';
      wrap.className = 'model-sample-clothes-tray';
      stage.insertAdjacentElement('afterend', wrap);
      stage.addEventListener('dragover', (e) => { e.preventDefault(); stage.classList.add('dragover-model'); });
      stage.addEventListener('dragleave', () => stage.classList.remove('dragover-model'));
      stage.addEventListener('drop', (e) => {
        e.preventDefault();
        stage.classList.remove('dragover-model');
        const id = e.dataTransfer ? e.dataTransfer.getData('text/plain') : '';
        if (id) wearSample(id);
      });
    }
    if (activeTrayRole === role) return;
    if (activeSampleOutfit && !SAMPLE_OUTFITS_BY_ROLE[role].some(o => o.id === activeSampleOutfit.id)) activeSampleOutfit = null;
    activeTrayRole = role;
    paintTray(wrap, role);
  }

  // Quick taps: the picture being drawn is finished and shown, then only the newest choice is drawn
  let profileBusy = false, profileNext = null;
  async function renderProfileAvatar(state) {
    if (profileBusy) { profileNext = state || {}; const st = document.getElementById('profile-live-avatar-container'); if (st) renderSampleOutfitTray(st, state); return; }
    profileBusy = true;
    try { await drawProfileAvatar(state); } finally {
      profileBusy = false;
      if (profileNext) { const n = profileNext; profileNext = null; renderProfileAvatar(n); }
    }
  }
  async function drawProfileAvatar(state) {
    const stage = document.getElementById('profile-live-avatar-container');
    if (!stage) return;
    renderSampleOutfitTray(stage, state);
    const seq = ++renderSeq;
    try {
      const url = await renderModelToDataUrl(state || {}, activeSampleOutfit || {});
      if (seq !== renderSeq) return;
      let img = stage.querySelector('.realistic-model-img');
      if (!img) {
        stage.innerHTML = '<img class="realistic-model-img" draggable="false" alt="">';
        img = stage.querySelector('img');
      }
      img.alt = `Your model${activeSampleOutfit ? `, wearing: ${activeSampleOutfit.label}` : ''}`;
      img.src = url;
    } catch (err) {
    }
  }

  let dayQueue = Promise.resolve();
  function renderItineraryAvatar(day, state) {
    const role = roleFor(state);
    const spec = specForDay(day, role, state);
    const uid = `day-model-${day ? day.dayNumber : 'x'}-${Math.random().toString(36).slice(2, 9)}`;
    setTimeout(() => {
      dayQueue = dayQueue.then(async () => {
        const holders = document.querySelectorAll(`[data-model-uid="${uid}"]`);
        if (!holders.length) return;
        try {
          const url = await renderModelToDataUrl(state || {}, spec);
          holders.forEach(el => { el.innerHTML = `<img src="${url}" alt="Day ${day ? day.dayNumber : ''} outfit on your model" class="realistic-model-img">`; });
        } catch (err) {
          holders.forEach(el => { el.innerHTML = ''; });
        }
      });
    }, 0);
    return `<div class="realistic-model-slot" data-model-uid="${uid}"><span class="model-loading-text">Dressing your model…</span></div>`;
  }

  window.AvatarPreview = {
    renderProfileAvatar,
    renderItineraryAvatar,
    // Sharp front and back pictures for the viewer that zooms and turns
    drawForViewer: async (look, state) => {
      const st = state || {}, spec = look ? specForDay(look, roleFor(st), st) : (activeSampleOutfit || {});
      const front = await renderModelToDataUrl(st, spec, { scale: 2, bare: true });
      const hs = heightScale(st), arms = []; // where each arm leaves the body, so it gets its own thickness when the model turns
      for (let y = 336; y < 655; y += 2) arms.push([1022 - CROP.y + (y - 1022) * hs, armGap(roleFor(st), y) * rowScale((y + 0.5) / H, st)[0] * hs]);
      return { arms, front, back: await renderModelToDataUrl(st, spec, { scale: 2, bare: true, back: true }), role: roleFor(st) };
    },
    drawLook: (look, state) => { const run = dayQueue.then(() => renderModelToDataUrl(state || {}, specForDay(look, roleFor(state), state))); dayQueue = run.catch(() => null); return run; },
    pieceThumb
  };
})();
