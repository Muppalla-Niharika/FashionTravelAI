/* ==========================================================================
   Client-Side Wardrobe Photo Analyzer - FashionTravelAI
   - Strictly accepts JPG, PNG, WebP (rejects HEIC, PDF, corrupt images)
   - Detects duplicates before adding
   - The reading itself runs in js/clothes-worker.js, in the background, only after an upload
   - Shrinks large images first; splits garments & reads pixel colours (zero filename guesses)
   - Photos never leave the user's device
   ========================================================================== */

(function () {
  'use strict';

  const GARMENT_NAMES = [
    'T-shirt', 'Shirt', 'Sleeveless top', 'Blouse', 'Crop top', 'Off-shoulder top', 'Sweater', 'Hoodie',
    'Cardigan', 'Denim jacket', 'Nehru jacket', 'Ethnic jacket', 'Jacket', 'Waterproof jacket', 'Blazer', 'Coat', 'Jeans', 'Trousers', 'Track pants',
    'Palazzo', 'Leggings', 'Shorts', 'Skirt', 'Dress', 'Sleeveless dress', 'Jumpsuit',
    'Saree', 'Saree blouse', 'Kurta', 'Kurti', 'Salwar', 'Lehenga',
    'Dupatta', 'Sherwani', 'Shoes', 'Waterproof shoes', 'Boots', 'Sandals',
    'Heels', 'Bag', 'Scarf', 'Hat', 'Sunglasses', 'Other'
  ];

  function isSupportedImageFile(file) {
    if (!file) return false;
    const type = String(file.type || '').toLowerCase();
    const name = String(file.name || '').toLowerCase();
    if (type === 'image/jpeg' || type === 'image/jpg' || type === 'image/png' || type === 'image/webp') {
      return true;
    }
    if (!type && /\.(jpe?g|png|webp)$/i.test(name)) {
      return true;
    }
    return false;
  }

  async function computeFileFingerprint(file) {
    try {
      const buf = await file.arrayBuffer();
      if (typeof crypto !== 'undefined' && crypto.subtle && crypto.subtle.digest) {
        const digest = await crypto.subtle.digest('SHA-256', buf);
        const bytes = Array.from(new Uint8Array(digest));
        return bytes.map(b => b.toString(16).padStart(2, '0')).join('');
      }
      return `${file.size}:${file.lastModified}:${buf.byteLength}`;
    } catch (e) {
      return `${file.size}:${file.name}`;
    }
  }

  function decodeAndShrinkImage(file, maxDim = 512) {
    return new Promise((resolve, reject) => {
      const objUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          if (!img.naturalWidth || !img.naturalHeight) {
            URL.revokeObjectURL(objUrl);
            reject(new Error('Invalid image dimensions'));
            return;
          }
          const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
          const w = Math.max(1, Math.round(img.naturalWidth * scale));
          const h = Math.max(1, Math.round(img.naturalHeight * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
          URL.revokeObjectURL(objUrl);
          resolve({ canvas, ctx, width: w, height: h, dataUrl });
        } catch (err) {
          URL.revokeObjectURL(objUrl);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        reject(new Error('Could not decode photo'));
      };
      img.src = objUrl;
    });
  }

  const nearestColorKey = (r, g, b) => (window.ColorKit ? window.ColorKit.nearestName([r, g, b], 'clothes').key : 'grey');

  /* ---------- Background reader ---------- */
  let worker = null, nextId = 1;
  const waiting = new Map();
  function reader() {
    if (worker) return worker;
    worker = new Worker(new URL('js/clothes-worker.js?v=71', document.baseURI), { type: 'module' });
    worker.onmessage = ({ data }) => {
      const job = waiting.get(data.id);
      if (!job) return;
      job.alive();
      if (data.progress) { if (job.onProgress) job.onProgress(data.progress); return; }
      waiting.delete(data.id);
      job.done(data);
    };
    worker.onerror = (e) => {
      worker = null;
      waiting.forEach(job => job.done({ error: 'stopped' }));
      waiting.clear();
    };
    return worker;
  }

  const blobToDataUrl = (blob) => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(blob); });

  // "Green and gold": only when the second colour has a clearly different name
  function secondColour(it) {
    if (!it.rgb || !it.second) return {};
    const a = nearestColorKey(...it.rgb), near = nearestColorKey(...it.second);
    const b = it.set && ['khaki', 'mustard', 'tan', 'light_brown'].includes(near) ? 'gold' : near; // woven zari
    if (a === b || (window.ColorKit && window.ColorKit.distance(it.rgb, it.second) < 0.13)) return {};
    return { color2: b, rgb2: it.second };
  }
  async function setPictures(set) {
    const out = { topRgb: set.topRgb || null, bottomRgb: set.bottomRgb || null, drapeRgb: set.drapeRgb || null };
    for (const k of ['top', 'bottom', 'whole']) if (set[k]) out[k] = await blobToDataUrl(set[k]);
    return out;
  }

  async function analyzeClothingPhoto(file, onProgress) {
    const small = await decodeAndShrinkImage(file, 1280);
    const blob = await new Promise(r => small.canvas.toBlob(r, 'image/jpeg', 0.92));
    let result;
    try {
      result = await new Promise((done) => {
        const id = nextId++;
        let timer;
        const alive = () => { clearTimeout(timer); timer = setTimeout(() => { waiting.delete(id); done({ error: 'no answer' }); }, 90000); };
        waiting.set(id, { onProgress, alive, done: (d) => { clearTimeout(timer); done(d); } });
        alive();
        reader().postMessage({ id, blob });
      });
    } catch (e) { result = { error: String(e) }; }
    if (result.error) {
      const c = document.createElement('canvas'), k = 360 / Math.max(small.width, small.height);
      c.width = Math.round(small.width * k); c.height = Math.round(small.height * k);
      c.getContext('2d').drawImage(small.canvas, 0, 0, c.width, c.height);
      return { status: 'model_failed', fallbackPhotoUrl: c.toDataURL('image/jpeg', 0.85), items: [], error: result.error };
    }
    if (!result.items.length) return { status: 'no_clothes', items: [] };
    const items = await Promise.all(result.items.map(async (it) => ({
      guessName: it.name, others: it.other, sure: it.sure, warmth: usualWarmth(it.name),
      color: it.rgb ? nearestColorKey(...it.rgb) : 'grey', rgb: it.rgb, ...secondColour(it), cut: it.cut,
      setPhotos: it.set ? await setPictures(it.set) : null, size: it.size, vector: it.vector, hidden: it.hidden || '',
      photoUrl: await blobToDataUrl(it.photo)
    })));
    return { status: 'ok', items };
  }

  function usualWarmth(name) {
    if (['Sweater', 'Hoodie', 'Coat', 'Boots'].includes(name)) return 'warm';
    if (['Jacket', 'Denim jacket', 'Cardigan', 'Nehru jacket', 'Blazer', 'Waterproof jacket', 'Jeans', 'Sherwani', 'Lehenga', 'Shoes', 'Scarf'].includes(name)) return 'medium';
    return 'light';
  }

  // The same garment seen in two photos: same kind, same shade and it looks the same
  function isSameGarment(a, b) {
    if (!a.vector || !b.vector || a.name !== b.name) return false;
    let s = 0;
    for (let i = 0; i < a.vector.length; i++) s += a.vector[i] * b.vector[i];
    const near = !a.rgb || !b.rgb || !window.ColorKit || window.ColorKit.distance(a.rgb, b.rgb) < 0.09;
    const complete = ['Lehenga', 'Saree', 'Sherwani'].includes(a.name);
    return near && s > (complete ? 0.965 : 0.9); // two different lehengas can look alike from far
  }

  function inferCategoryAndAttributes(garmentName, warmthWord) {
    const clean = String(garmentName || 'Other').trim();
    const key = clean.toLowerCase().replace(/[\s-]+/g, '_');

    let category = 'top';
    if (['dress', 'sleeveless_dress', 'jumpsuit', 'saree', 'kurta', 'kurti', 'lehenga', 'sherwani'].includes(key)) {
      category = 'full';
    } else if (['jacket', 'denim_jacket', 'nehru_jacket', 'ethnic_jacket', 'cardigan', 'waterproof_jacket', 'blazer', 'coat'].includes(key)) {
      category = 'outerwear';
    } else if (['jeans', 'trousers', 'track_pants', 'palazzo', 'leggings', 'shorts', 'skirt', 'salwar'].includes(key)) {
      category = 'bottom';
    } else if (['shoes', 'waterproof_shoes', 'boots', 'sandals', 'heels'].includes(key)) {
      category = 'footwear';
    } else if (['bag', 'scarf', 'hat', 'sunglasses', 'dupatta', 'other'].includes(key)) {
      category = 'accessory';
    }

    const wMap = { light: 1, medium: 2, warm: 4 };
    const warmth = wMap[String(warmthWord || 'medium').toLowerCase()] || 2;

    return {
      name: clean,
      subCategory: key,
      category,
      warmth,
      material: key.includes('waterproof') ? 'waterproof' : (['sweater', 'coat'].includes(key) ? 'wool' : (clean === 'Saree' ? 'silk' : 'cotton'))
    };
  }

  window.WardrobeVision = {
    GARMENT_NAMES,
    isSupportedImageFile,
    computeFileFingerprint,
    analyzeClothingPhoto,
    inferCategoryAndAttributes,
    isSameGarment,
    usualWarmth
  };
})();
