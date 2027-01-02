/* ==========================================================================
   FashionTravelAI: colours
   Knows real colour names (including Indian fabric names), understands words like
   "light", "dark" or "pastel", codes like #0B6E4F, and small spelling mistakes.
   Compares shades the way eyes do (OKLab), not by raw RGB.
   ========================================================================== */
(function () {
  'use strict';
  // name:hex. The 18 basic colours come first and keep their own keys.
  const RAW = `red:C92A2A,maroon:6B1D2F,pink:E38FA3,orange:D96B27,yellow:E1B43E,green:2F6E48,olive:566B44,blue:2D6CB2,navy:1E2D4A,sky blue:7CBEE8,purple:6E468E,lavender:B9A7DA,brown:704A30,beige:DAC8AE,white:F5F5F2,black:1C1E22,grey:84888E,gold:C6A048,
emerald green:047857,emerald:047857,bottle green:0B4F3A,forest green:22543D,dark green:1B4332,sage green:9CAF88,sage:9CAF88,mint green:A8E0C2,mint:A8E0C2,pista green:B5D99C,pistachio:B5D99C,parrot green:4CB944,lime green:9BD13C,lime:B5E048,neon green:39FF14,sea green:2E8B6B,jade:00A36C,moss green:6B7B3A,army green:4B5320,military green:4B5320,mehendi green:6E7F2B,henna green:6E7F2B,light green:A7D8A0,pastel green:BFE3C0,fern green:4F7942,avocado:6F8F3F,hunter green:355E3B,khaki green:78804B,olive green:566B44,
teal:0F766E,dark teal:0B4F4A,peacock blue:0B6E8A,peacock green:00756F,turquoise:36C5C0,aqua:5FD6DA,cyan:22B8CF,firozi:2BB7C4,rama green:00907A,
light blue:A9CFEA,pale blue:BAD9E2,powder blue:B6D3E8,baby blue:A9D3F0,ice blue:D3E8F3,steel blue:4A7FA8,cobalt blue:1F47B5,cobalt:1F47B5,royal blue:2A4FC2,electric blue:1E63FF,denim blue:46628A,denim:46628A,indigo:3B3A8C,midnight blue:141C3A,dark blue:1B2F66,navy blue:1E2D4A,ink blue:1B2440,cerulean:2A8CC4,slate blue:5C6FA8,pastel blue:BCD8EC,periwinkle:9AA3E0,ocean blue:1C6E99,
burgundy:7A1F35,wine:641C34,wine red:641C34,cherry red:B11226,crimson:B0152F,scarlet:E0301E,blood red:8A0A14,dark red:8C1C1C,brick red:A33B2C,tomato red:E04B33,ruby:9B1B3A,ruby red:9B1B3A,rust:B0532A,rust orange:B0532A,rose red:C2274F,coral:F0806A,coral red:EC5F52,salmon:F29A88,salmon pink:F29A88,cranberry:9E1B3C,tomato:E04B33,vermilion:DB4025,
hot pink:EC3E8F,rani pink:D61C7B,rani:D61C7B,magenta:C4218A,fuchsia:D12BA0,baby pink:F6C6D2,light pink:F5C5CF,pastel pink:F6CDD6,blush pink:EBBFBF,blush:EBBFBF,dusty pink:CB9797,dusty rose:C08A8E,rose pink:E58CA3,rose:D9738F,rose gold:B76E79,onion pink:C98C99,bubblegum pink:F58BB9,neon pink:FF4FA3,dark pink:C43B70,mauve:AE8296,nude pink:DDB0A2,gajri pink:F07C86,
peach:F7C0A0,peach pink:F6B2A0,apricot:F5B27D,burnt orange:BC5321,light orange:F3B27A,dark orange:C4550F,neon orange:FF7A1A,tangerine:F0852B,pumpkin:D9701E,terracotta:B0562F,copper:A8623A,amber:E39A1E,saffron:F09A2A,kesari:F0852B,
mustard:C99A2C,mustard yellow:D3A12B,haldi yellow:E8B021,turmeric:DDA01F,lemon yellow:F3E463,lemon:F3E463,light yellow:F6E9A5,pastel yellow:F7ECB0,butter yellow:F4E3A1,golden yellow:E5AC2D,golden:C6A048,neon yellow:E8F62A,ochre:C28A2B,canary yellow:F5DD42,
lilac:C6AEDB,violet:6A3FA0,dark purple:43256B,light purple:B89AD8,pastel purple:CDBDE6,plum:6B2F5B,aubergine:3D2142,brinjal:41204A,eggplant:3D2142,grape:5B3278,orchid:BF7ABF,wisteria:B6A2D8,royal purple:5A2D91,
off white:F3EFE4,ivory:F4EFE0,cream:F2E8D0,pearl white:EFEBE3,eggshell:EDE6D6,ecru:DCCFB4,milk white:F8F6F0,snow white:FBFBFB,champagne:E8D5B0,vanilla:F1E4BE,
light brown:A98058,dark brown:47301F,chocolate brown:4B2E20,chocolate:4B2E20,coffee brown:553A28,coffee:553A28,tan:C19A6B,camel:BC925C,khaki:B7A77A,taupe:8F8175,mocha:7D5C48,chestnut:7B4530,caramel:B87A43,sand:D5BF98,nude:DDBFA6,skin:DDB493,skin colour:DDB493,fawn:C5A178,biscuit:DAC19A,walnut:5F4634,cinnamon:A6643D,bronze:97703E,mahogany:5C2A21,espresso:35231A,
light grey:C2C5C9,dark grey:4E5257,charcoal:3A3E44,charcoal grey:3A3E44,ash grey:A7ABA8,ash:A7ABA8,silver:BFC2C7,platinum:D5D7DA,slate grey:5E6B78,slate:5E6B78,steel grey:6C757D,smoke grey:8C9196,stone:B3AB9B,gunmetal:383F45,graphite:3E4248,mouse grey:8A8680,jet black:0E0F11,off black:232428,ink black:131418`;
  const DICT = {};
  RAW.replace(/\s*\n\s*/g, '').split(',').forEach(p => { const [n, h] = p.split(':'); DICT[n.trim()] = h.trim(); });
  const BASIC = Object.keys(DICT).slice(0, 18);

  const custom = {}; // exact shades picked from a photo or typed as a code
  const slug = (s) => String(s || '').toLowerCase().trim().replace(/[\s-]+/g, '_');
  const words = (s) => String(s || '').toLowerCase().replace(/_/g, ' ').trim();
  const hexToRgb = (h) => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  const toHex = (c) => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();

  function lab(c) {
    const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const r = f(c[0]), g = f(c[1]), b = f(c[2]);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function fromLab(o) {
    const l = Math.pow(o[0] + 0.3963377774 * o[1] + 0.2158037573 * o[2], 3), m = Math.pow(o[0] - 0.1055613458 * o[1] - 0.0638541728 * o[2], 3), s = Math.pow(o[0] - 0.0894841775 * o[1] - 1.291485548 * o[2], 3);
    const f = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(Math.max(0, v), 1 / 2.4) - 0.055);
    return [f(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), f(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), f(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)].map(v => Math.max(0, Math.min(255, Math.round(v))));
  }
  // Lightness counts less than hue, so a shirt in shade and in sun stays the same colour
  function distance(a, b) {
    const x = lab(a), y = lab(b);
    return Math.hypot((x[0] - y[0]) * 0.75, (x[1] - y[1]) * 1.6, (x[2] - y[2]) * 1.6);
  }

  function rgbOf(key) {
    if (!key) return null;
    const s = slug(key);
    if (custom[s]) return custom[s];
    const d = DICT[words(key)] || DICT[words(key).replace(/gray/g, 'grey')];
    return d ? hexToRgb(d) : null;
  }
  const labelOf = (key) => { const w = words(key); return w.charAt(0).toUpperCase() + w.slice(1); };

  const PULL = 4, HUE = 0.2;
  // Everyday words for clothes. The exact shade is kept beside the name.
  const CLOTHES = BASIC.concat(['emerald green', 'bottle green', 'sage green', 'mint green', 'light green', 'teal', 'turquoise', 'light blue', 'pale blue', 'royal blue', 'denim blue', 'dark blue', 'wine red', 'coral', 'peach', 'hot pink', 'light pink', 'dusty pink', 'magenta', 'rust', 'mustard', 'cream', 'tan', 'khaki', 'light brown', 'dark brown', 'light grey', 'dark grey', 'dark purple']);
  function nearestName(rgb, onlyBasic) {
    let best = null, bd = 9;
    const own = lab(rgb), tint = Math.hypot(own[1], own[2]);
    (onlyBasic === 'clothes' ? CLOTHES : (onlyBasic ? BASIC : Object.keys(DICT))).forEach(n => {
      const c = hexToRgb(DICT[n]), o = lab(c), t = Math.hypot(o[1], o[2]);
      let d = distance(rgb, c);
      if (t < 0.02 && tint > 0.024) d += (tint - 0.024) * PULL;            // washed-out denim is blue, not grey
      if (t < 0.02 && tint > 0.024 && own[0] < 0.34) d += 0.12;             // dark silk is dark green or navy, not black
      if (t >= 0.03 && tint > 0.02) d += Math.abs(Math.sin((Math.atan2(own[2], own[1]) - Math.atan2(o[2], o[1])) / 2)) * HUE; // keep the hue family
      if (d < bd - 1e-6) { bd = d; best = n; }
    });
    return { name: best, key: slug(best), distance: bd };
  }

  // Keep the exact shade under its closest name
  function register(rgb, wanted) {
    const near = nearestName(rgb);
    if (!wanted && near.distance < 0.012) return near.key;
    const base = slug(wanted || near.name);
    let k = base, i = 2;
    while ((custom[k] && distance(custom[k], rgb) > 0.012) || (!custom[k] && DICT[words(k)])) k = `${base}_${i++}`;
    custom[k] = rgb.map(Math.round);
    return k;
  }

  function edits(a, b) {
    const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
    for (let j = 0; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[m][n];
  }

  const MODS = { light: [0.13, 0.75], pale: [0.17, 0.6], pastel: [0.18, 0.55], soft: [0.09, 0.7], baby: [0.16, 0.65], dark: [-0.13, 0.9], deep: [-0.1, 1.05], bright: [0.05, 1.3], neon: [0.12, 1.7], dusty: [0.02, 0.5], muted: [0, 0.5], warm: [0, 1], cool: [0, 1], burnt: [-0.08, 0.95] };

  /* Any text to a colour: { key, rgb, label } or null when it is not a colour at all */
  function parse(text) {
    let q = String(text || '').toLowerCase().replace(/gray/g, 'grey').replace(/colou?r(ed)?\b/g, ' ').replace(/[^a-z0-9#(),.\s-]/g, ' ').replace(/[\s-]+/g, ' ').trim();
    if (!q) return null;
    const hx = q.match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/);
    if (hx && (q[0] === '#' || /\d/.test(q))) {
      const h = hx[1].length === 3 ? hx[1].split('').map(c => c + c).join('') : hx[1];
      const rgb = hexToRgb(h), key = register(rgb); return { key, rgb, label: labelOf(key) };
    }
    const nums = q.match(/^(?:rgb)?\s*\(?\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*\)?$/);
    if (nums) { const rgb = nums.slice(1, 4).map(v => Math.min(255, Number(v))), key = register(rgb); return { key, rgb, label: labelOf(key) }; }
    q = q.replace(/\b(shade|tone|type|kind|of|the|a|very|little|bit|like)\b/g, ' ').replace(/\s+/g, ' ').trim();
    const ok = (n) => ({ key: slug(n), rgb: hexToRgb(DICT[n]), label: labelOf(n) });
    if (DICT[q]) return ok(q);
    const ws = q.split(' ');
    if (ws.length === 2 && DICT[`${ws[1]} ${ws[0]}`]) return ok(`${ws[1]} ${ws[0]}`);
    // "light mustard", "deep emerald"
    if (ws.length > 1 && MODS[ws[0]]) {
      const base = parse(ws.slice(1).join(' '));
      if (base) {
        const o = lab(base.rgb), m = MODS[ws[0]];
        const rgb = fromLab([Math.max(0.12, Math.min(0.97, o[0] + m[0])), o[1] * m[1], o[2] * m[1]]);
        const key = register(rgb, `${ws[0]} ${base.label}`); return { key, rgb, label: labelOf(key) };
      }
    }
    // small spelling mistakes
    const flat = q.replace(/ /g, ''); let best = null, bd = 99;
    Object.keys(DICT).forEach(n => { const d = edits(flat, n.replace(/ /g, '')); if (d < bd) { bd = d; best = n; } });
    if (bd <= (flat.length >= 9 ? 2 : flat.length >= 5 ? 1 : 0)) return ok(best);
    // "bluish teal", "shiny copper": use the last real colour word
    for (let i = ws.length - 1; i >= 0; i--) if (DICT[ws[i]] && ws.length > 1) return ok(ws[i]);
    return null;
  }

  // Is this garment colour one of the listed colours? Works on shades, not on names.
  function matches(itemKey, itemRgb, list) {
    if (!list || !list.length) return false;
    const mine = itemRgb || rgbOf(itemKey);
    return list.some(k => {
      if (!itemRgb && slug(k) === slug(itemKey)) return true;
      const c = rgbOf(k);
      return Boolean(mine && c && distance(mine, c) < 0.085);
    });
  }

  window.ColorKit = {
    parse, matches, distance, nearestName, register, rgbOf, labelOf, toHex, slug,
    hexOf: (k) => { const c = rgbOf(k); return c ? toHex(c) : null; },
    names: () => Object.keys(DICT),
    clothesNames: () => CLOTHES.slice(),
    exportCustom: () => Object.assign({}, custom),
    importCustom: (o) => { Object.entries(o || {}).forEach(([k, v]) => { if (Array.isArray(v) && v.length === 3) custom[k] = v.map(Number); }); }
  };
})();
