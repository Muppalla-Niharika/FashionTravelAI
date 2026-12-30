/* ==========================================================================
   Reads clothes from photos in the background, so the page never freezes.
   1. finds each garment on the person   2. cleans its outline
   3. names it with a fashion model      4. reads its real colour
   Everything runs on this device. Photos are never uploaded.
   ========================================================================== */
import './clothes-core.js';
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';
const Core = self.ClothesCore;

const AREAS = {
  'upper-clothes': { min: 0.028, names: ['T-shirt', 'Shirt', 'Blouse', 'Off-shoulder top', 'Crop top', 'Sweater', 'Hoodie', 'Saree blouse', 'Kurta', 'Kurti', 'Jacket', 'Waterproof jacket', 'Blazer', 'Coat', 'Sherwani', 'Dress', 'Saree', 'Lehenga'], plain: 'T-shirt' },
  pants: { min: 0.024, names: ['Jeans', 'Trousers', 'Track pants', 'Palazzo', 'Leggings', 'Shorts', 'Salwar'], plain: 'Trousers' },
  skirt: { min: 0.024, names: ['Skirt', 'Shorts', 'Lehenga', 'Saree'], plain: 'Skirt' },
  dress: { min: 0.035, names: ['Dress', 'Jumpsuit', 'Saree', 'Kurta', 'Kurti', 'Lehenga', 'Sherwani', 'Coat', 'Skirt'], plain: 'Dress' },
  shoes: { min: 0.004, names: ['Shoes', 'Boots', 'Sandals', 'Heels'], plain: 'Shoes' },
  bag: { min: 0.012, names: ['Bag'], plain: 'Bag' },
  scarf: { min: 0.018, names: ['Scarf', 'Dupatta'], plain: 'Scarf' },
  hat: { min: 0.007, names: ['Hat'], plain: 'Hat' },
  sunglasses: { min: 0.0025, names: ['Sunglasses'], plain: 'Sunglasses' }
};

let ready = null, names = [], vectors = null;
const tell = (id, text) => self.postMessage({ id, progress: text });

function load(id) {
  if (ready) return ready;
  ready = (async () => {
    const T = await import(LIB);
    T.env.allowLocalModels = false;
    const sizes = {};
    const progress_callback = (p) => {
      if (!p || p.status !== 'progress' || !p.total) return;
      sizes[p.file] = [p.loaded, p.total];
      const all = Object.values(sizes).reduce((s, v) => [s[0] + v[0], s[1] + v[1]], [0, 0]);
      tell(id, `Getting the clothes reader ready, first time only (${Math.round(all[0] / 1e6)} of ${Math.max(92, Math.round(all[1] / 1e6))} MB)`);
    };
    const finder = await T.pipeline('image-segmentation', 'Xenova/segformer_b2_clothes', { dtype: 'q8', device: 'wasm', progress_callback });
    let namer = null;
    try {
      const [vision, list, bin] = await Promise.all([
        T.SiglipVisionModel.from_pretrained('Marqo/marqo-fashionSigLIP', { dtype: 'q4', device: 'wasm', progress_callback }),
        fetch(new URL('../assets/clothes/names.json', import.meta.url)).then(r => r.json()),
        fetch(new URL('../assets/clothes/names.bin', import.meta.url)).then(r => r.arrayBuffer())
      ]);
      namer = vision; names = list; vectors = new Float32Array(bin);
    } catch (e) { }
    return { T, finder, namer };
  })();
  ready.catch(() => { ready = null; });
  return ready;
}

// How the garment looks on a plain white background, as in a shop photo
function onWhite(bitmap, m, w, h, size) {
  const [x0, y0, x1, y1] = m.box, bw = x1 - x0, bh = y1 - y0;
  const sx = bitmap.width / w, sy = bitmap.height / h;
  const s = Math.min(1, 900 / Math.max(bw * sx, bh * sy)), cw = Math.max(1, Math.round(bw * sx * s)), ch = Math.max(1, Math.round(bh * sy * s));
  // Smooth outline: the small mask is drawn enlarged
  const small = new OffscreenCanvas(w, h), sg = small.getContext('2d'), md = sg.createImageData(w, h);
  for (let i = 0; i < w * h; i++) md.data[i * 4 + 3] = m.mask[i] ? 255 : 0;
  sg.putImageData(md, 0, 0);
  const cut = new OffscreenCanvas(cw, ch), g = cut.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(small, x0, y0, bw, bh, 0, 0, cw, ch);
  g.globalCompositeOperation = 'source-in';
  g.drawImage(bitmap, x0 * sx, y0 * sy, bw * sx, bh * sy, 0, 0, cw, ch);
  const out = new OffscreenCanvas(size, size), o = out.getContext('2d', { willReadFrequently: true });
  return { cut, cw, ch, out, o };
}

async function nameIt(L, view, size) {
  if (!L.namer) return null;
  view.o.fillStyle = '#fff'; view.o.fillRect(0, 0, size, size);
  const k = (size * 0.94) / Math.max(view.cw, view.ch);
  view.o.imageSmoothingQuality = 'high';
  view.o.drawImage(view.cut, (size - view.cw * k) / 2, (size - view.ch * k) / 2, view.cw * k, view.ch * k);
  const d = view.o.getImageData(0, 0, size, size).data, n = size * size, f = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) { f[i] = d[i * 4] / 127.5 - 1; f[n + i] = d[i * 4 + 1] / 127.5 - 1; f[2 * n + i] = d[i * 4 + 2] / 127.5 - 1; }
  const res = await L.namer({ pixel_values: new L.T.Tensor('float32', f, [1, 3, size, size]) });
  const v = Array.from((res.image_embeds || res.pooler_output).data), len = Math.hypot(...v), e = v.map(q => q / len), dim = e.length;
  const score = {};
  names.forEach((nm, i) => { let s = 0; for (let q = 0; q < dim; q++) s += e[q] * vectors[i * dim + q]; score[nm] = s; });
  return { score, vector: e };
}

function measureCut(m, w, isBottom) {
  if (!isBottom) return 'fits';
  const [x0, y0, x1, y1] = m.box, len = y1 - y0;
  const wide = (a, b) => { let s = 0, c = 0; for (let y = Math.round(y0 + len * a); y <= y0 + len * b && y < y1; y++) { let n = 0; for (let x = x0; x < x1; x++) n += m.mask[y * w + x]; s += n; c++; } return c ? s / c : 0; };
  const waist = wide(0.02, 0.1), leg = wide(0.8, 0.92) / 2;
  if (len / Math.max(1, waist) < 1.7) return 'fits';
  return waist > 0 && leg / waist > 0.56 ? 'baggy' : 'fits';
}

const meanLab = (px, mask) => {
  const s = [0, 0, 0]; let n = 0;
  for (let i = 0; i < mask.length; i += 3) if (mask[i]) { const l = Core.toLab(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]); s[0] += l[0]; s[1] += l[1]; s[2] += l[2]; n++; }
  return n > 20 ? s.map(v => v / n) : null;
};

// The other kinds a whole outfit could be, to be sure before calling it a lehenga or a saree
const NOT_A_SET = ['Dress', 'Jumpsuit', 'Kurta', 'Kurti', 'T-shirt', 'Shirt', 'Blouse', 'Coat', 'Jacket', 'Hoodie', 'Sweater', 'Jeans', 'Trousers', 'Palazzo', 'Salwar', 'Track pants', 'Shorts'];

const joined = (list, n) => { const m = new Uint8Array(n); list.forEach(p => { if (p) for (let i = 0; i < n; i++) m[i] |= p[i]; }); return m; };

// Where a lehenga's blouse ends and its skirt begins
function splitAtWaist(m, w, h, upper, skirt) {
  const [x0, y0, x1, y1] = m.box, count = (mask, y) => { let c = 0; for (let x = x0; x < x1; x++) c += mask[y * w + x]; return c; };
  if (upper && skirt) {
    let last = y0, first = y1;
    for (let y = y0; y < y1; y++) { const a = count(upper, y), b = count(skirt, y); if (a > b && a > (x1 - x0) * 0.12) last = y; if (b > a && b > (x1 - x0) * 0.12 && y < first) first = y; }
    if (first > y0 + (y1 - y0) * 0.12 && first < y0 + (y1 - y0) * 0.6) return [Math.min(last + 1, first), first];
  }
  // Drawn as one piece: the narrowest row between the bust and the hips is the waist
  let best = -1, least = Infinity;
  for (let y = Math.round(y0 + (y1 - y0) * 0.2); y < y0 + (y1 - y0) * 0.46; y++) { const c = count(m.mask, y); if (c < least) { least = c; best = y; } }
  let a = best, b = best;
  while (a > y0 && count(m.mask, a) < least * 1.12 + 2) a--;
  while (b < y1 && count(m.mask, b) < least * 1.12 + 2) b++;
  return least < (x1 - x0) * 0.1 ? [a, b] : [best, best];
}

// The waist between blouse and skirt belongs to the picture, otherwise there is a hole in the dress
function withWaist(m, w, h) {
  const out = new Uint8Array(m.mask), [x0, y0, x1, y1] = m.box, L = [], R = [], tall = (y1 - y0) * 0.15;
  for (let x = x0; x < x1; x++) { // short gaps from top to bottom are the waist
    let last = -1;
    for (let y = y0; y < y1; y++) {
      if (!m.mask[y * w + x]) continue;
      if (last >= 0 && y - last > 1 && y - last < tall) for (let q = last + 1; q < y; q++) out[q * w + x] = 1;
      last = y;
    }
  }
  for (let y = y0; y < y1; y++) { let l = -1, r = -1; for (let x = x0; x < x1; x++) if (out[y * w + x]) { if (l < 0) l = x; r = x; } L[y] = l; R[y] = r; }
  for (let y = y0 + 1; y < y1; y++) {
    if (L[y] < 0) { // an empty row: carry on from the rows above and below
      let a = y - 1, b = y + 1;
      while (a > y0 && L[a] < 0) a--; while (b < y1 - 1 && L[b] < 0) b++;
      if (L[a] < 0 || L[b] < 0) continue;
      for (let x = Math.round(Math.max(L[a], L[b])); x <= Math.min(R[a], R[b]); x++) out[y * w + x] = 1;
      continue;
    }
    let gap = -1;
    for (let x = L[y]; x <= R[y]; x++) {
      if (!out[y * w + x]) { if (gap < 0) gap = x; }
      else if (gap >= 0) { if (x - gap < (x1 - x0) * 0.42) for (let q = gap; q < x; q++) out[y * w + q] = 1; gap = -1; }
    }
  }
  return Object.assign({}, m, { mask: out });
}

const toPicture = async (view, size, fill) => {
  const pic = new OffscreenCanvas(fill ? Math.max(1, Math.round(view.cw * Math.min(1, size / Math.max(view.cw, view.ch)))) : size, fill ? Math.max(1, Math.round(view.ch * Math.min(1, size / Math.max(view.cw, view.ch)))) : size);
  const g = pic.getContext('2d'), k = fill ? pic.width / view.cw : (size * 0.956) / Math.max(view.cw, view.ch);
  g.imageSmoothingQuality = 'high';
  g.drawImage(view.cut, (pic.width - view.cw * k) / 2, (pic.height - view.ch * k) / 2, view.cw * k, view.ch * k);
  return pic.convertToBlob({ type: 'image/webp', quality: 0.9 });
};

/* Is something in front of the cloth? Hair or hands between the left and right edge of the garment hide a part
   of it, and a garment that runs out of the picture is cut off. */
function whatHides(mask, hair, arms, w, h) {
  let own = 0, byHair = 0, byHand = 0, first = h, last = 0, sideRows = 0;
  for (let y = 0; y < h; y++) {
    let l = -1, r = -1;
    for (let x = 0; x < w; x++) if (mask[y * w + x]) { if (l < 0) l = x; r = x; own++; }
    if (l < 0) continue;
    if (y < first) first = y;
    last = y;
    if (l < 2 || r > w - 3) sideRows++;
    for (let x = l; x <= r; x++) { const i = y * w + x; if (hair && hair[i]) byHair++; else if (arms && arms[i]) byHand++; }
  }
  if (!own) return '';
  if (last > h - 4 || sideRows > (last - first) * 0.2) return 'cut';
  if (byHair > own * 0.035) return 'hair';
  if (byHand > own * 0.13) return 'hand';
  return '';
}

/* A lehenga or saree is one complete set: blouse, skirt and dupatta from the same photo stay together. */
async function readSet(L, full, px, w, h, parts, gain) {
  const keys = ['upper-clothes', 'skirt', 'dress', 'scarf', 'pants'].filter(k => parts[k]);
  if (!L.namer || !keys.length) return null;
  const m = Core.cleanMask(joined(keys.map(k => parts[k]), w * h), w, h);
  if (m.area < w * h * 0.05 || m.box[3] - m.box[1] < (m.box[2] - m.box[0]) * 1.05) return null;
  const hit = await nameIt(L, onWhite(full, withWaist(m, w, h), w, h, 224), 224);
  const setName = hit.score.Lehenga > hit.score.Saree ? 'Lehenga' : 'Saree', best = hit.score[setName];
  const rival = Math.max(...NOT_A_SET.map(n => hit.score[n]));
  if (best < rival + 0.004) return null;
  const view = onWhite(full, withWaist(m, w, h), w, h, 224), gainOf = (c) => (c ? Core.daylight(c, gain) : null);
  const colour = (mask) => { const c = Core.mainColour(px, mask, w, h, 0.13); if (!c) return null;
    // Embroidery can cover more than the cloth it sits on, so a much stronger colour counts for more
    const vivid = (rgb) => { const [, p, q] = Core.toLab(...rgb); return 0.5 + Math.hypot(p, q) / 0.15; };
    const flip = c.second && c.secondShare * vivid(c.second) > c.share * vivid(c.rgb);
    return { rgb: gainOf(flip ? c.second : c.rgb), second: gainOf(flip ? c.rgb : c.second), share: flip ? c.secondShare : c.share };
  };
  const all = colour(m.mask);
  const set = {};
  if (setName === 'Lehenga') {
    const [a, b] = splitAtWaist(m, w, h, parts['upper-clothes'], parts.skirt || parts.pants);
    const take = (from, to) => { const q = new Uint8Array(w * h); for (let y = Math.max(0, from); y < Math.min(h, to); y++) for (let x = 0; x < w; x++) q[y * w + x] = m.mask[y * w + x]; return Core.cleanMask(q, w, h); };
    const top = take(m.box[1], a), low = take(b, m.box[3]);
    if (top.area > 60 && low.area > 200) {
      set.top = await toPicture(onWhite(full, top, w, h, 224), 420, true);
      set.bottom = await toPicture(onWhite(full, low, w, h, 224), 720, true);
      set.topRgb = (colour(top.mask) || {}).rgb; set.bottomRgb = (colour(low.mask) || {}).rgb;
      set.drapeRgb = null;
      if (!set.drapeRgb && set.bottomRgb) { // the dupatta hangs down one side of the skirt
        const x0 = low.box[0], span = low.box[2] - x0, yEnd = b + (low.box[3] - b) * 0.45;
        const side = (from, to) => { const q = new Uint8Array(w * h); for (let y = b; y < yEnd; y++) for (let x = Math.round(x0 + span * from); x < x0 + span * to; x++) q[y * w + x] = low.mask[y * w + x]; const c = colour(q) || {}; return c.share > 0.6 ? c.rgb : null; };
        const gap = (c) => (c ? Math.hypot(c[0] - set.bottomRgb[0], c[1] - set.bottomRgb[1], c[2] - set.bottomRgb[2]) : 0);
        const hang = [side(0.05, 0.42), side(0.58, 0.95)].sort((p, q) => gap(q) - gap(p))[0];
        if (gap(hang) > 55) set.drapeRgb = hang;
      }
      if (parts.scarf) { const s = Core.cleanMask(parts.scarf, w, h); if (s.area > w * h * 0.012) set.drapeRgb = (colour(s.mask) || {}).rgb; }
    }
  } else {
    set.whole = await toPicture(onWhite(full, m, w, h, 224), 720, true);
  }
  // The skirt gives the main colour. The second one is the blouse, dupatta or border that differs from it.
  let main = all ? all.rgb : null, second = all ? all.second : null;
  if (set.bottomRgb) {
    set.drapeRgb = set.drapeRgb || set.bottomRgb;
    const far = (c) => c && Math.hypot(c[0] - set.bottomRgb[0], c[1] - set.bottomRgb[1], c[2] - set.bottomRgb[2]) > 60;
    const strength = (c) => { const [, p, q] = Core.toLab(...c); return Math.hypot(p, q); };
    main = all && all.share > 0.3 && far(all.rgb) && strength(all.rgb) > strength(set.bottomRgb) * 1.35 ? all.rgb : set.bottomRgb; // heavy embroidery hides the cloth of the skirt
    second = main === set.bottomRgb ? [set.topRgb, set.drapeRgb, all && all.rgb, all && all.second].find(far) || null : null;
  }
  const other = ['Lehenga', 'Saree', 'Dress'].filter(n => n !== setName);
  return { keys, item: { name: setName, other, sure: Math.min(best - rival, Math.abs(hit.score.Lehenga - hit.score.Saree)), rgb: main, second, cut: 'fits', size: m.area / (w * h), photo: await toPicture(view, 480), set, vector: hit.vector.map(v => Math.round(v * 1e4) / 1e4) } };
}

async function readPhoto(id, blob) {
  const L = await load(id);
  tell(id, 'Finding each garment');
  const full = await createImageBitmap(blob);
  const s = Math.min(1, 640 / Math.max(full.width, full.height)), w = Math.max(1, Math.round(full.width * s)), h = Math.max(1, Math.round(full.height * s));
  const c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(full, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data;
  const segs = await L.finder(new L.T.RawImage(new Uint8ClampedArray(px), w, h, 4).rgb());

  const gain = Core.photoLight(px, w * h);
  const parts = {}; let hair = null, arms = null, body = 0;
  for (const seg of segs) {
    const label = String(seg.label || '').toLowerCase();
    const src = seg.mask.data, mask = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) mask[i] = src[i] > 0 ? 1 : 0;
    if (label === 'hair') { hair = mask; continue; }
    if (/arm/.test(label)) { if (arms) { for (let i = 0; i < mask.length; i++) arms[i] |= mask[i]; } else arms = mask; continue; }
    if (label === 'face') { body = 1; continue; }
    const key = /shoe/.test(label) ? 'shoes' : label;
    if (!AREAS[key]) continue;
    if (parts[key]) for (let i = 0; i < mask.length; i++) parts[key][i] |= mask[i]; else parts[key] = mask;
  }

  tell(id, 'Reading what each one is');
  const items = [];
  const whole = await readSet(L, full, px, w, h, parts, gain);
  if (whole) { whole.item.hidden = whatHides(joined(whole.keys.map(k => parts[k]), w * h), hair, arms, w, h); items.push(whole.item); whole.keys.forEach(k => delete parts[k]); }
  for (const key of Object.keys(parts)) {
    const rule = AREAS[key], m = Core.cleanMask(parts[key], w, h);
    if (m.area < w * h * rule.min || m.fill < 0.16) continue;            // a scrap, not a garment
    if (Math.min(m.box[2] - m.box[0], m.box[3] - m.box[1]) < 18) continue;
    const view = onWhite(full, m, w, h, 224);
    const hit = await nameIt(L, view, 224);
    let name = rule.plain, other = [], sure = 0;
    if (hit) {
      const list = rule.names.map(n => [n, hit.score[n] - (n === 'Saree blouse' ? 0.03 : (n === 'Off-shoulder top' || n === 'Crop top' ? 0.014 : 0))]).sort((a, b) => b[1] - a[1]);
      const noise = Math.max(hit.score._junk, hit.score._skin, key === 'hat' || key === 'scarf' ? hit.score._hair : -1);
      const anyBest = Math.max(...names.filter(n => n[0] !== '_').map(n => hit.score[n]));
      if (noise > list[0][1]) continue;                                  // hair, skin or background
      if ((key === 'hat' || key === 'sunglasses' || key === 'scarf' || key === 'bag') && list[0][1] < anyBest - 0.03) continue; // it looks like something else
      name = list[0][0]; other = list.slice(1, 4).map(l => l[0]); sure = list.length > 1 ? list[0][1] - list[1][1] : 0.1;
    }
    if (key === 'hat' && hair) {                                         // a "hat" in the colour of the hair is hair
      const a = meanLab(px, m.mask), b = meanLab(px, hair);
      if (a && b && Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.075) continue;
    }
    if (key === 'hat' && !hit && !body) continue;
    const col = Core.mainColour(px, m.mask, w, h);
    if (col) { col.rgb = Core.daylight(col.rgb, gain); if (col.second) col.second = Core.daylight(col.second, gain); }
    const pic = new OffscreenCanvas(360, 360), pg = pic.getContext('2d'), k = 344 / Math.max(view.cw, view.ch);
    pg.imageSmoothingQuality = 'high';
    pg.drawImage(view.cut, (360 - view.cw * k) / 2, (360 - view.ch * k) / 2, view.cw * k, view.ch * k);
    const photo = await pic.convertToBlob({ type: 'image/webp', quality: 0.88 });
    items.push({ name, other, sure, rgb: col ? col.rgb : null, second: col ? col.second : null, cut: measureCut(m, w, key === 'pants'), size: m.area / (w * h), photo, vector: hit ? hit.vector.map(v => Math.round(v * 1e4) / 1e4) : null,
      hidden: ['upper-clothes', 'pants', 'skirt', 'dress'].includes(key) ? whatHides(parts[key], hair, arms, w, h) : '' });
  }
  full.close();
  // Nothing else in the photo of a set is a separate top, skirt or scarf
  if (whole) return items.filter(i => i === whole.item || !['Scarf', 'Dupatta', 'Saree', 'Lehenga'].includes(i.name));
  const drape = items.find(i => i.name === 'Saree' || i.name === 'Lehenga');
  if (drape && drape.rgb) {
    const lab = (c) => Core.toLab(...c);
    const near = (a, b) => { const x = lab(a), y = lab(b); return Math.hypot(x[1] - y[1], x[2] - y[2]) < 0.06; };
    return items.filter(i => !(['Scarf', 'Dupatta'].includes(i.name) && i.rgb && near(i.rgb, drape.rgb)));
  }
  return items;
}

let line = Promise.resolve();
self.onmessage = ({ data }) => {
  const { id, blob, warm } = data;
  line = line.then(async () => {
    try {
      if (warm) { await load(id); self.postMessage({ id, items: [] }); return; }
      self.postMessage({ id, items: await readPhoto(id, blob) });
    } catch (e) { self.postMessage({ id, error: String((e && e.message) || e) }); }
  });
};
