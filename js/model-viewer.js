/* ==========================================================================
   Look closer: zoom into the model and turn it all the way round.
   The front is the drawn picture. The body gets its roundness from its own outline,
   and the back is worked out from the same clothes and hair.
   ========================================================================== */
(function () {
  'use strict';

  const PW = 480, PH = 1030, STEP = 3, NX = PW / STEP, NY = Math.floor(PH / STEP);
  let box = null, gl = null, prog = null, parts = null, frame = 0, request = 0, opener = null, flat = null;
  const view = { yaw: 0, zoom: 1, x: 0, y: 0, spin: false };

  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

  // Colours run a little past the edge, so no pale line shows where the picture ends
  function pixels(img) {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const own = g.getImageData(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-over';
    for (let r = 2; r <= 10; r += 2) [[r, 0], [-r, 0], [0, r], [0, -r]].forEach(([x, y]) => g.drawImage(img, x, y));
    const wide = g.getImageData(0, 0, c.width, c.height);
    for (let p = 3; p < own.data.length; p += 4) if (own.data[p] < 250) { own.data[p - 3] = wide.data[p - 3]; own.data[p - 2] = wide.data[p - 2]; own.data[p - 1] = wide.data[p - 1]; }
    return own;
  }

  // Depth from the outline: thin parts become round, wide parts fuller
  function depthOf(pic, arms) {
    const n = (NX + 1) * (NY + 1), inside = new Uint8Array(n), u = new Float32Array(n), k = pic.width / PW;
    for (let j = 1; j < NY; j++) for (let i = 1; i < NX; i++) inside[j * (NX + 1) + i] = pic.data[((Math.min(pic.height - 1, Math.round(j * STEP * k)) * pic.width + Math.round(i * STEP * k)) * 4) + 3] > 100 ? 1 : 0;
    const w = 1.93, row = NX + 1, body = inside.slice(); // the arms hang beside the body, they are not part of it
    arms.forEach(([y, half]) => { const j = Math.round(y / STEP); if (j > 0 && j < NY) [-1, 1].forEach(s => { body[j * row + Math.round((239.5 + s * half) / STEP)] = 0; }); });
    for (let t = 0; t < 260; t++) for (let j = 1; j < NY; j++) for (let i = 1; i < NX; i++) {
      const p = j * row + i;
      if (body[p]) u[p] += w * ((u[p - 1] + u[p + 1] + u[p - row] + u[p + row] + STEP * STEP) / 4 - u[p]);
    }
    const ease = (a, b, v) => { const q = Math.max(0, Math.min(1, (v - a) / (b - a))); return q * q * (3 - 2 * q); };
    const z = new Float32Array(n);
    for (let j = 0; j <= NY; j++) {
      const y = j * STEP + 40, full = y < 260 ? 1.02 - 0.36 * ease(205, 255, y) : 0.66 + 0.34 * ease(600, 800, y);
      for (let i = 0; i <= NX; i++) { const p = j * row + i, r = Math.sqrt(2 * Math.max(0, u[p])); z[p] = 92 * Math.tanh(r * full / 92); }
    }
    return { inside, z };
  }

  function shape(depth, side, role) {
    const row = NX + 1, { inside, z } = depth, pos = new Float32Array(row * (NY + 1) * 3), nor = new Float32Array(pos.length), uv = new Float32Array(row * (NY + 1) * 2), idx = [];
    const nose = role === 'man' ? [239.7, 122, 141] : [239.2, 138, 156], deep = new Float32Array(z.length);
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const p = j * row + i, x = i * STEP, y = j * STEP;
      let d = z[p];
      if (side > 0 && inside[p]) {
        if (y > nose[1] - 22 && y < nose[2] + 8) { const up = Math.max(0, Math.min(1, (y - nose[1] + 16) / (nose[2] - nose[1] + 12))) * Math.max(0, Math.min(1, (nose[2] + 7 - y) / 5)); d += 10 * up * Math.exp(-Math.pow((x - nose[0]) / 5.5, 2)); }
        if (y > 935) d += 30 * Math.min(1, (y - 935) / 30) * Math.min(1, d / 12); // the feet point forwards
      }
      deep[p] = d * side;
      pos[p * 3] = x - 239.5; pos[p * 3 + 1] = 515 - y; pos[p * 3 + 2] = deep[p];
      uv[p * 2] = x / PW; uv[p * 2 + 1] = y / PH;
    }
    for (let j = 1; j < NY; j++) for (let i = 1; i < NX; i++) {
      const p = j * row + i, gx = (deep[p + 1] - deep[p - 1]) / (2 * STEP), gy = (deep[p - row] - deep[p + row]) / (2 * STEP), l = Math.hypot(gx, gy, 1);
      nor[p * 3] = -gx * side / l; nor[p * 3 + 1] = -gy * side / l; nor[p * 3 + 2] = side / l;
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const p = j * row + i; if (inside[p] || inside[p + 1] || inside[p + row] || inside[p + row + 1]) idx.push(p, p + row, p + 1, p + 1, p + row, p + row + 1); }
    return { pos, nor, uv, idx: new Uint32Array(idx) };
  }

  const VERT = `#version 300 es
  in vec3 pos; in vec3 nor; in vec2 uv; uniform vec4 cam; uniform vec2 look, size; out vec2 at; out float lit;
  void main() {
    float c = cos(cam.x), s = sin(cam.x);
    vec3 p = vec3(pos.x * c + pos.z * s, pos.y, pos.z * c - pos.x * s), n = vec3(nor.x * c + nor.z * s, nor.y, nor.z * c - nor.x * s);
    float far = 2600.0, k = far / (far - p.z) * cam.y;
    gl_Position = vec4((p.x + look.x) * k * 2.0 / size.x, (p.y + look.y) * k * 2.0 / size.y, -p.z / 1000.0, 1.0);
    at = uv; lit = 0.87 + 0.13 * smoothstep(-0.1, 0.8, n.z);
  }`;
  const FRAG = `#version 300 es
  precision mediump float; in vec2 at; in float lit; uniform sampler2D pic; uniform float cut; out vec4 o;
  void main() { vec4 c = texture(pic, at); if (c.a < cut) discard; o = vec4(c.rgb * lit, 1.0); }`;

  function start(canvas) {
    gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
    if (!gl) return false;
    prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(([kind, src]) => { const s = gl.createShader(kind); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); });
    ['pos', 'nor', 'uv'].forEach((n, i) => gl.bindAttribLocation(prog, i, n));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; return false; }
    gl.useProgram(prog); gl.enable(gl.DEPTH_TEST);
    return true;
  }
  function upload(mesh, pic) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    [[mesh.pos, 3], [mesh.nor, 3], [mesh.uv, 2]].forEach(([a, n], i) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.STATIC_DRAW);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(w => gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE));
    return { vao, tex, count: mesh.idx.length };
  }

  function draw() {
    frame = 0;
    if (!box || box.hidden) return;
    const c = box.querySelector('canvas'), w = c.clientWidth, h = c.clientHeight;
    if (view.spin) { view.yaw += 0.012; again(); }
    const fit = Math.min(w / 440, h / 1010);
    view.y = Math.max(-520, Math.min(520, view.y)); view.x = Math.max(-240, Math.min(240, view.x));
    if (view.zoom <= 1.01) { view.x = 0; view.y = 0; }
    box.querySelector('[data-view="out"]').disabled = view.zoom <= 1.01;
    box.querySelector('[data-view="in"]').disabled = view.zoom >= 5.99;
    if (flat) { flat.style.transform = `scale(${view.zoom}) translate(${view.x * fit}px, ${-view.y * fit}px)`; return; }
    if (!parts) return;
    const dpr = 2; // drawn twice as fine, so the edges stay smooth
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    gl.viewport(0, 0, c.width, c.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(gl.getUniformLocation(prog, 'cam'), view.yaw, fit * view.zoom, 0, 0);
    gl.uniform2f(gl.getUniformLocation(prog, 'look'), view.x, view.y);
    gl.uniform2f(gl.getUniformLocation(prog, 'size'), w, h);
    const facing = Math.abs(Math.cos(view.yaw));
    gl.uniform1f(gl.getUniformLocation(prog, 'cut'), 0.42 * Math.max(0, Math.min(1, (facing - 0.9) / 0.08))); // from the side the two halves have to meet
    parts.forEach(p => { gl.bindVertexArray(p.vao); gl.bindTexture(gl.TEXTURE_2D, p.tex); gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_INT, 0); });
  }
  const again = () => { if (!frame) frame = requestAnimationFrame(draw); };

  function zoomTo(z) { view.zoom = Math.max(1, Math.min(6, z)); again(); }
  // Close-ups of the places people want to see
  const PLACES = { whole: [1, 0], face: [4.4, -395], hands: [2.6, -20], feet: [3.2, 440] };
  function go(name) { const [z, y] = PLACES[name]; view.spin = false; view.yaw = 0; view.zoom = z; view.x = 0; view.y = y; paintSpin(); again(); }
  function paintSpin() { const b = box.querySelector('[data-view="spin"]'); b.setAttribute('aria-pressed', String(view.spin)); b.textContent = view.spin ? 'Stop' : 'Turn round'; }

  function build() {
    box = document.createElement('div');
    box.className = 'viewer';
    box.id = 'model-viewer';
    box.hidden = true;
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Look closer at the model');
    box.innerHTML = `
      <button type="button" class="viewer-close" data-view="close" aria-label="Close">×</button>
      <div class="viewer-stage"><canvas tabindex="0" aria-label="Your model. Drag to turn, pinch to zoom."></canvas><p class="viewer-wait" role="status">Getting your model ready</p></div>
      <p class="viewer-tip">Drag to turn. Pinch or use + to zoom.</p>
      <div class="viewer-bar">
        <button type="button" data-view="spin" aria-pressed="false">Turn round</button>
        <button type="button" data-go="whole">Whole</button>
        <button type="button" data-go="face">Face</button>
        <button type="button" data-go="hands">Hands</button>
        <button type="button" data-go="feet">Shoes</button>
        <button type="button" data-view="out" aria-label="Zoom out">−</button>
        <button type="button" data-view="in" aria-label="Zoom in">+</button>
      </div>
      <p class="viewer-note">The sides and back are worked out from the front picture, so they are approximate.</p>`;
    document.body.appendChild(box);
    const canvas = box.querySelector('canvas'), points = new Map();
    let gap = 0;
    canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); points.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; if (view.spin) { view.spin = false; paintSpin(); } });
    canvas.addEventListener('pointermove', (e) => {
      const was = points.get(e.pointerId);
      if (!was) return;
      points.set(e.pointerId, [e.clientX, e.clientY]);
      const fit = Math.min(canvas.clientWidth / 440, canvas.clientHeight / 1010) * view.zoom;
      if (points.size === 2) {
        const [a, b] = Array.from(points.values()), d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (gap) zoomTo(view.zoom * d / gap);
        gap = d;
        view.x += (e.clientX - was[0]) / fit / 2; view.y -= (e.clientY - was[1]) / fit / 2;
      } else {
        view.yaw += (e.clientX - was[0]) * 0.0095 / Math.sqrt(view.zoom);
        view.y -= (e.clientY - was[1]) / fit;
      }
      again();
    });
    ['pointerup', 'pointercancel'].forEach(n => canvas.addEventListener(n, (e) => { points.delete(e.pointerId); gap = 0; }));
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoomTo(view.zoom * Math.exp(-e.deltaY * 0.0016)); }, { passive: false });
    canvas.addEventListener('dblclick', () => go(view.zoom > 1.2 ? 'whole' : 'face'));
    canvas.addEventListener('keydown', (e) => {
      const k = { ArrowLeft: () => { view.yaw -= 0.2; }, ArrowRight: () => { view.yaw += 0.2; }, ArrowUp: () => { view.y -= 40 / view.zoom; }, ArrowDown: () => { view.y += 40 / view.zoom; }, '+': () => zoomTo(view.zoom * 1.3), '=': () => zoomTo(view.zoom * 1.3), '-': () => zoomTo(view.zoom / 1.3) }[e.key];
      if (k) { e.preventDefault(); k(); again(); }
    });
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.go) go(b.dataset.go);
      else if (b.dataset.view === 'close') close();
      else if (b.dataset.view === 'in') zoomTo(view.zoom * 1.4);
      else if (b.dataset.view === 'out') zoomTo(view.zoom / 1.4);
      else { view.spin = !view.spin; if (view.spin) { view.zoom = 1; } paintSpin(); again(); }
    });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      if (e.key !== 'Tab') return;
      const all = Array.from(box.querySelectorAll('button:not(:disabled), canvas')), at = all.indexOf(document.activeElement);
      if (e.shiftKey ? at <= 0 : at === all.length - 1) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus(); }
    });
    window.addEventListener('resize', again);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); close(); box.remove(); box = null; gl = null; parts = null; });
  }

  function close() {
    if (!box || box.hidden) return;
    request++;
    box.hidden = true;
    view.spin = false;
    if (parts && gl) parts.forEach(p => { gl.deleteTexture(p.tex); gl.deleteVertexArray(p.vao); });
    parts = null;
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
  }

  async function open(look, state, from) {
    if (!box) build();
    const mine = ++request, wait = box.querySelector('.viewer-wait'), canvas = box.querySelector('canvas');
    opener = from || document.activeElement;
    Object.assign(view, { yaw: 0, zoom: 1, x: 0, y: 0, spin: false });
    paintSpin();
    box.hidden = false;
    wait.hidden = false; wait.textContent = 'Getting your model ready';
    canvas.style.visibility = 'hidden';
    if (flat) { flat.remove(); flat = null; }
    box.querySelector('.viewer-close').focus({ preventScroll: true });
    try {
      const shot = await window.AvatarPreview.drawForViewer(look, state);
      const [front, back] = await Promise.all([load(shot.front), load(shot.back)]);
      if (mine !== request) return;
      if (gl || start(canvas)) {
        const a = pixels(front), b = pixels(back), depth = depthOf(a, shot.arms), rear = depthOf(b, shot.arms);
        parts = [upload(shape(depth, 1, shot.role), a), upload(shape(rear, -1, shot.role), b)];
        canvas.style.visibility = '';
      } else { // no 3D on this device: zooming still works
        flat = front; flat.className = 'viewer-flat'; flat.alt = 'Your model';
        canvas.style.visibility = ''; canvas.after(flat);
        box.querySelector('[data-view="spin"]').hidden = true;
        box.querySelector('.viewer-tip').textContent = 'This device can zoom, but it cannot turn the model.';
      }
      wait.hidden = true;
      again();
    } catch (e) { if (mine === request) wait.textContent = 'The model could not be drawn. Close this and try again.'; }
  }

  window.ModelViewer = { open, close, view, redraw: again };
})();
