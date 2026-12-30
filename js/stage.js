/* ==========================================================================
   Look stage: one person in front, the next looks soft behind.
   Swipe, arrow keys, or tap a person at the side.
   ========================================================================== */
(function () {
  'use strict';
  function create(el, opts) {
    let at = 0, count = 0;
    const figs = new Map();
    const track = document.createElement('div');
    track.className = 'stage-track';
    el.appendChild(track);

    const wrap = (i) => (opts.loop ? ((i % count) + count) % count : i);
    const offset = (i) => {
      let d = i - at;
      if (opts.loop && count > 2) { if (d > count / 2) d -= count; if (d < -count / 2) d += count; }
      return d;
    };
    const place = (fresh) => {
      for (let i = 0; i < count; i++) {
        const d = offset(i), near = Math.abs(d) <= 2;
        let f = figs.get(i);
        if (!near) { if (f && !opts.keep) { f.remove(); figs.delete(i); } else if (f) f.dataset.pos = d < 0 ? 'l2' : 'r2'; continue; }
        if (!f) {
          f = document.createElement('div');
          f.className = 'stage-fig';
          f.dataset.pos = d < 0 ? 'l2' : 'r2';
          f.addEventListener('click', () => { if (i !== at && !moved) go(i); });
          track.appendChild(f);
          figs.set(i, f);
          if (!fresh) void f.offsetWidth; // start outside, then glide in
        }
        f.dataset.pos = d === 0 ? 'c' : (d < 0 ? (d === -1 ? 'l1' : 'l2') : (d === 1 ? 'r1' : 'r2'));
        f.setAttribute('aria-hidden', String(d !== 0));
        opts.fill(i, f);
      }
    };
    const go = (i) => {
      const n = wrap(i);
      if (n < 0 || n >= count || n === at) return;
      at = n;
      place();
      if (opts.onChange) opts.onChange(at);
    };

    let x0 = null, y0 = 0, moved = false;
    el.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; moved = false; });
    window.addEventListener('pointerup', (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.3) { moved = true; go(at + (dx < 0 ? 1 : -1)); setTimeout(() => { moved = false; }, 60); }
    });
    window.addEventListener('pointercancel', () => { x0 = null; });
    el.addEventListener('dragstart', (e) => e.preventDefault());
    el.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(at + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(at - 1); }
    });

    return {
      go,
      next: () => go(at + 1),
      prev: () => go(at - 1),
      get index() { return at; },
      // New content. The person in front only moves if the position changed.
      set(total, index) {
        if (total !== count) { figs.forEach(f => f.remove()); figs.clear(); }
        const fresh = !figs.size;
        count = total;
        at = Math.max(0, Math.min(total - 1, index));
        place(fresh);
      }
    };
  }
  window.LookStage = { create };
})();
