/* ==========================================================================
   Reading clothes from a photo: shared maths, used inside the background worker
   ========================================================================== */
(function (root) {
  'use strict';
  const toLab = (r, g, b) => {
    const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    r = f(r); g = f(g); b = f(b);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  };

  /* The garment's real colour. Pixels are grouped by hue, the biggest group wins, and
     deep shadows are left out. A plain average turns stripes and shadows into mud. */
  function mainColour(px, mask, w, h, least = 0.2) {
    const list = [];
    const step = Math.max(1, Math.round(Math.sqrt(w * h / 60000)));
    for (let y = 2; y < h - 2; y += step) {
      for (let x = 2; x < w - 2; x += step) {
        const i = y * w + x;
        if (!mask[i] || !mask[i - 2] || !mask[i + 2] || !mask[i - 2 * w] || !mask[i + 2 * w]) continue; // edges mix with the background
        const q = i * 4;
        list.push([px[q], px[q + 1], px[q + 2], ...toLab(px[q], px[q + 1], px[q + 2])]);
      }
    }
    if (list.length < 12) return null;
    list.sort((a, b) => a[3] - b[3]);
    const K = 5;
    let c = Array.from({ length: K }, (_, k) => list[Math.floor((k + 0.5) / K * list.length)].slice(3));
    const own = new Uint8Array(list.length);
    for (let it = 0; it < 9; it++) {
      const sum = Array.from({ length: K }, () => [0, 0, 0, 0]);
      list.forEach((p, i) => {
        let b = 0, bd = 9;
        for (let k = 0; k < K; k++) { const d = 0.45 * (p[3] - c[k][0]) ** 2 + 2.6 * ((p[4] - c[k][1]) ** 2 + (p[5] - c[k][2]) ** 2); if (d < bd) { bd = d; b = k; } }
        own[i] = b; const s = sum[b]; s[0] += p[3]; s[1] += p[4]; s[2] += p[5]; s[3]++;
      });
      c = c.map((o, k) => (sum[k][3] ? [sum[k][0] / sum[k][3], sum[k][1] / sum[k][3], sum[k][2] / sum[k][3]] : o));
    }
    // Light and shadow of one cloth belong together
    const group = c.map((_, k) => k);
    for (let a = 0; a < K; a++) for (let b = a + 1; b < K; b++) if (Math.hypot(c[a][1] - c[b][1], c[a][2] - c[b][2]) < 0.032 && Math.abs(c[a][0] - c[b][0]) < 0.24) { const from = group[b], to = group[a]; group.forEach((g, i) => { if (g === from) group[i] = to; }); }
    // A vivid cloth changes strength in its folds, but its hue stays the same
    const hue = (k) => Math.atan2(c[k][2], c[k][1]), strong = (k) => Math.hypot(c[k][1], c[k][2]);
    for (let a = 0; a < K; a++) for (let b = a + 1; b < K; b++) {
      const turn = Math.abs(Math.atan2(Math.sin(hue(a) - hue(b)), Math.cos(hue(a) - hue(b))));
      if (strong(a) > 0.032 && strong(b) > 0.032 && turn < 0.22 && Math.abs(c[a][0] - c[b][0]) < 0.34 && Math.max(strong(a), strong(b)) / Math.min(strong(a), strong(b)) < 2.2) { const from = group[b], to = group[a]; group.forEach((g, i) => { if (g === from) group[i] = to; }); }
    }
    const size = {};
    list.forEach((p, i) => { const g = group[own[i]]; size[g] = (size[g] || 0) + 1; });
    const order = Object.keys(size).map(Number).sort((a, b) => size[b] - size[a]);
    const best = order[0];
    const shadeOf = (g) => {
      const own2 = list.filter((p, i) => group[own[i]] === g), part = own2.slice(Math.floor(own2.length * 0.35), Math.max(Math.floor(own2.length * 0.92), Math.floor(own2.length * 0.35) + 1));
      return [0, 1, 2].map(k => part.map(p => p[k]).sort((a, b) => a - b)[part.length >> 1]);
    };
    // A second real colour, as in a green and gold lehenga or a striped shirt
    const next = order.slice(1).find(g => size[g] > list.length * least);
    const from = 0.4, to = least < 0.2 ? 0.85 : 0.92; // silk shines, so its brightest part is not its colour
    const mine = list.filter((p, i) => group[own[i]] === best); // still sorted dark to light
    const cut = mine.slice(Math.floor(mine.length * from), Math.max(Math.floor(mine.length * to), Math.floor(mine.length * from) + 1));
    const med = (k) => cut.map(p => p[k]).sort((a, b) => a - b)[cut.length >> 1];
    return { rgb: [med(0), med(1), med(2)], share: mine.length / list.length, second: next === undefined ? null : shadeOf(next), secondShare: next === undefined ? 0 : size[next] / list.length };
  }

  /* Keeps the real garment and drops loose specks around it */
  function cleanMask(mask, w, h) {
    const id = new Int32Array(w * h), sizes = [0], stack = [];
    for (let s = 0; s < w * h; s++) {
      if (!mask[s] || id[s]) continue;
      const n = sizes.length; let c = 0;
      stack.push(s); id[s] = n;
      while (stack.length) {
        const i = stack.pop(); c++;
        const x = i % w;
        if (x > 0 && mask[i - 1] && !id[i - 1]) { id[i - 1] = n; stack.push(i - 1); }
        if (x < w - 1 && mask[i + 1] && !id[i + 1]) { id[i + 1] = n; stack.push(i + 1); }
        if (i >= w && mask[i - w] && !id[i - w]) { id[i - w] = n; stack.push(i - w); }
        if (i < w * (h - 1) && mask[i + w] && !id[i + w]) { id[i + w] = n; stack.push(i + w); }
      }
      sizes.push(c);
    }
    const top = Math.max(...sizes), out = new Uint8Array(w * h);
    let area = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
    for (let i = 0; i < w * h; i++) {
      if (!id[i] || sizes[id[i]] < top * 0.14) continue;
      out[i] = 1; area++;
      const x = i % w, y = (i / w) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return { mask: out, area, box: [x0, y0, x1 + 1, y1 + 1], fill: area / Math.max(1, (x1 + 1 - x0) * (y1 + 1 - y0)) };
  }

  // The light of the photo: evening sun and shade change every colour a little. This takes part of it back out.
  function photoLight(px, n) {
    const hist = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)];
    for (let i = 0; i < n; i += 3) for (let k = 0; k < 3; k++) hist[k][px[i * 4 + k]]++;
    const total = Math.ceil(n / 3), top = hist.map(h => { let c = 0; for (let v = 255; v >= 0; v--) { c += h[v]; if (c > total * 0.03) return Math.max(60, v); } return 255; });
    const raw = top.map(v => 1 + (Math.max(0.95, Math.min(1.35, 248 / v)) - 1) * 0.7), mean = (raw[0] + raw[1] + raw[2]) / 3;
    return raw.map(v => (v / mean) * Math.min(mean, 1.07)); // takes the tint out without making the cloth look paler than it is
  }
  const daylight = (rgb, gain) => rgb.map((v, k) => Math.min(255, Math.round(v * gain[k])));

  root.ClothesCore = { mainColour, photoLight, daylight, cleanMask, toLab };
})(typeof self !== 'undefined' ? self : globalThis);
