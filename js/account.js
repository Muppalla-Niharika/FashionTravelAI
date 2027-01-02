/* ==========================================================================
   Trip history, and an account (username, email, password) that carries trips
   and groups to any phone.
   Without an account everything stays on this device. Photos never leave it.
   The key below is meant to be public: the database only lets each person
   read and change their own trips.
   ========================================================================== */
(function () {
  const URL_ = 'https://qqdecwtpazrzetxefidt.supabase.co', KEY = 'sb_publishable_kaDfrg96hyANytjCtPnwjg_cZoPbduv';
  const SESSION = 'ftai_account_v1', GONE = 'ftai_trips_gone_v1', KNOWN = 'ftai_known_v1'; // KNOWN: someone has signed in here before
  const $ = (id) => document.getElementById(id);
  const read = (k, or) => { try { return JSON.parse(localStorage.getItem(k)) || or; } catch (e) { return or; } };
  const write = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private window */ } };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  let me = read(SESSION, null), renewing = null, syncing = null, making = false, after = null;

  /* ---------- Talking to the server ---------- */
  async function call(path, { method = 'GET', body, token, prefer } = {}) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 12000);
    try {
      const headers = { apikey: KEY, 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      if (prefer) headers.Prefer = prefer;
      const res = await fetch(URL_ + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: stop.signal });
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
      if (!res.ok) throw Object.assign(new Error('refused'), { status: res.status, code: (data && (data.error_code || data.code)) || '' });
      return data;
    } finally { clearTimeout(timer); }
  }
  function remember(d) {
    me = { access: d.access_token, refresh: d.refresh_token, until: Date.now() + (d.expires_in || 3600) * 1000, id: d.user.id, email: d.user.email, name: String((d.user.user_metadata && d.user.user_metadata.username) || d.user.email.split('@')[0]).slice(0, 24) };
    write(SESSION, me);
  }
  const tell = () => window.dispatchEvent(new Event('ftai:account'));
  function forget() { me = null; write(SESSION, null); write(GONE, null); tell(); }
  async function token() {
    if (!me) throw Object.assign(new Error('signed out'), { status: 401 });
    if (me.until - Date.now() > 60000) return me.access;
    renewing = renewing || call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: me.refresh } })
      .then(remember).catch(e => { if (e.status === 400 || e.status === 401 || e.status === 403) { forget(); paint(); } throw e; }).finally(() => { renewing = null; });
    await renewing;
    return me.access;
  }
  const say = (e) => ({
    invalid_credentials: 'The email or password is wrong.', user_already_exists: 'This email already has an account. Please sign in.', email_exists: 'This email already has an account. Please sign in.',
    weak_password: 'Please choose a stronger password.', email_address_invalid: 'Please check the email address.', validation_failed: 'Please check the email address.',
    email_not_confirmed: 'Please open the link in the email we sent you first.', over_request_rate_limit: 'Too many tries. Please wait a few minutes.', over_email_send_rate_limit: 'Too many new accounts right now. Please try again later.'
  }[e.code] || (e.status === 429 ? 'Too many tries. Please wait a few minutes.' : 'We could not reach the server. Your trips are still safe on this device.'));

  /* ---------- Trips on this device and in the account ---------- */
  const H = () => window.TripHistory;
  function sync() {
    if (!me || !H()) return Promise.resolve();
    if (syncing) return syncing;
    syncing = (async () => {
      const t = await token(), gone = read(GONE, []);
      for (const id of gone) await call(`/rest/v1/trips?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', token: t });
      write(GONE, null);
      const far = await call('/rest/v1/trips?select=id,name,date_from,date_to,data,updated_at&order=updated_at.desc&limit=50', { token: t }) || [];
      const all = new Map(far.map(r => [r.id, { id: r.id, name: r.name, from: r.date_from, to: r.date_to, data: r.data, at: Date.parse(r.updated_at) || 0, synced: true }])), up = [];
      H().list().forEach(x => { const r = all.get(x.id); if (!r && x.synced) return; /* deleted on another device */ if (!r || (x.at || 0) > r.at + 999) { all.set(x.id, x); up.push(x); } });
      if (up.length) await call('/rest/v1/trips?on_conflict=user_id,id', { method: 'POST', token: t, prefer: 'resolution=merge-duplicates,return=minimal', body: up.map(x => ({ id: x.id, name: String(x.name).slice(0, 300), date_from: x.from, date_to: x.to, data: x.data, updated_at: new Date(x.at || Date.now()).toISOString() })) });
      up.forEach(x => { x.synced = true; });
      H().replace([...all.values()].sort((a, b) => (b.at || 0) - (a.at || 0)));
      paint();
    })().finally(() => { syncing = null; });
    return syncing;
  }
  let later = 0;
  window.addEventListener('ftai:trips', (e) => {
    if (me && e.detail && e.detail.removed) write(GONE, [...new Set(read(GONE, []).concat(e.detail.removed))]);
    paint();
    if (me) { clearTimeout(later); later = setTimeout(() => sync().catch(() => {}), 1500); }
  });
  window.addEventListener('online', () => sync().catch(() => {}));

  /* ---------- The history window ---------- */
  function paint() {
    const box = $('history-list');
    if (!box || !H()) return;
    const WS = window.WeatherService, today = WS.getLocalTodayYMD(), trips = H().list();
    const row = (t) => `<li><button type="button" class="trip-open" data-open="${esc(t.id)}"><strong>${esc(t.name)}</strong><span>${esc(WS.formatShortDate(t.from))} to ${esc(WS.formatShortDate(t.to))}</span></button><button type="button" class="trip-x" data-remove="${esc(t.id)}" aria-label="Delete ${esc(t.name)}">×</button></li>`;
    const part = (title, list) => (list.length ? `<h3>${title}</h3><ul>${list.map(row).join('')}</ul>` : '');
    box.innerHTML = trips.length ? part('Coming up', trips.filter(t => t.to >= today)) + part('Past trips', trips.filter(t => t.to < today))
      : '<p class="history-empty">No trips yet. A trip is saved here when its outfits are ready.</p>';
    $('history-clear').hidden = !trips.length;
    $('history-note').textContent = 'Saved in your account. Sign in on any phone or laptop to see it.';
    paintAccount();
  }
  // Signed out: only the sign in page shows, with this same form in it. Signed in: the website opens
  function lock(on) {
    const root = document.documentElement, card = $('account-form').closest('.account-dialog'), home = $(on ? 'gate-form' : 'account-modal');
    if (card.parentNode !== home) { home.appendChild(card); if (on) $('account-modal').style.display = 'none'; }
    if (root.classList.contains('locked') === on) return;
    root.classList.toggle('locked', on);
    if (on) { const P = window.PlannerEngine, over = $('planner-overlay'); ['history-modal', 'group-modal'].forEach(id => { $(id).style.display = 'none'; }); if (P && over && over.classList.contains('active')) P.close(); }
    else { write(KNOWN, 1); window.dispatchEvent(new Event('resize')); } // pictures measure themselves again
    window.scrollTo(0, 0);
  }
  function paintAccount() {
    document.querySelectorAll('.nav-sign, .drawer-link.open-account').forEach(b => { b.textContent = me ? me.name : 'Sign in'; b.setAttribute('aria-label', me ? `Your account: ${me.name}` : 'Sign in'); });
    lock(!me);
    $('account-out').hidden = Boolean(me);
    $('account-in').hidden = !me;
    $('account-name-row').hidden = !making;
    $('account-title').textContent = me ? me.name : (making ? 'Make an account' : 'Sign in');
    $('account-why').textContent = me ? '' : (making ? 'It is free. Your trips and groups are saved in it. Your photos stay on this device.' : 'Welcome back. Your trips and groups are waiting.');
    $('account-go').textContent = making ? 'Make my account' : 'Sign in';
    $('account-switch').textContent = making ? 'I already have an account' : 'Make a new account';
    $('account-pass').autocomplete = making ? 'new-password' : 'current-password';
    $('account-pass').placeholder = making ? 'At least 8 letters' : '';
    if (me) $('account-email').textContent = me.email;
  }
  let back = null;
  const show = (id, first) => { back = document.activeElement; $(id).style.display = 'flex'; $(first).focus({ preventScroll: true }); };
  const hide = (id) => { $(id).style.display = 'none'; if (back && back.offsetParent) back.focus({ preventScroll: true }); };
  function open() { paint(); show('history-modal', 'history-close'); if (me) sync().catch(() => {}); }
  function close() { hide('history-modal'); }
  // The sign in window. `next` runs once the person is in, for example to join the group they asked for
  function openAccount(fresh, next, why) {
    if ($('history-modal').style.display !== 'none') close();
    after = next || null; making = Boolean(fresh); note(''); paintAccount();
    if (why && !me) $('account-why').textContent = why;
    if (!me) return; // the form is on the page already
    show('account-modal', 'account-close');
  }
  function closeAccount() { after = null; $('account-pass').value = ''; reveal(false); note(''); if (me) hide('account-modal'); }
  const note = (text) => { $('account-msg').textContent = text || ''; };
  function reveal(on) { $('account-pass').type = on ? 'text' : 'password'; $('account-show').textContent = on ? 'Hide' : 'Show'; $('account-show').setAttribute('aria-pressed', String(on)); }
  async function submit() {
    const email = $('account-mail').value.trim(), pass = $('account-pass').value, go = $('account-go'), name = $('account-name').value.replace(/\s+/g, ' ').trim();
    if (making && name.length < 2) { note('Please choose a username with at least 2 letters.'); $('account-name').focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { note('Please type your full email address.'); $('account-mail').focus(); return; }
    if (pass.length < 8) { note('The password needs at least 8 letters or numbers.'); $('account-pass').focus(); return; }
    go.disabled = true; note(making ? 'Making your account' : 'Signing in');
    try {
      const d = await call(making ? '/auth/v1/signup' : '/auth/v1/token?grant_type=password', { method: 'POST', body: making ? { email, password: pass, data: { username: name } } : { email, password: pass } });
      if (!d.access_token) { note('Please open the link in the email we sent you, then sign in.'); return; }
      const next = after;
      remember(d); closeAccount(); making = false; paint(); tell();
      $('account-modal').style.display = 'none';
      if (next) next();
      await sync().catch(() => {});
    } catch (e) { note(say(e)); } finally { go.disabled = false; }
  }
  async function signOut() {
    note('Signing out');
    try { await sync(); } catch (e) { if (!window.confirm('We could not save your newest changes to your account. Sign out anyway?')) { note(''); return; } }
    if (me) call('/auth/v1/logout?scope=local', { method: 'POST', token: me.access }).catch(() => {});
    forget(); H().replace([]); paint(); note('You are signed out. Your trips and groups are safe in your account.');
  }
  async function removeAccount() {
    if (!window.confirm('Delete your account, every trip in it, and your messages in groups? This cannot be undone.')) return;
    try { await call('/rest/v1/rpc/delete_my_account', { method: 'POST', token: await token(), body: {} }); forget(); H().replace([]); paint(); note('Your account and trips are deleted.'); } catch (e) { note(say(e)); }
  }
  function mode(m) { making = m; note(''); paintAccount(); $(m ? 'account-name' : 'account-mail').focus({ preventScroll: true }); }

  document.addEventListener('DOMContentLoaded', () => {
    if (!$('history-modal')) return;
    document.querySelectorAll('.open-history').forEach(b => b.addEventListener('click', open));
    $('history-close').addEventListener('click', close);
    $('history-modal').addEventListener('click', (e) => { if (e.target === $('history-modal')) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('history-modal').style.display !== 'none') close(); if (e.key === 'Escape' && $('account-modal').style.display !== 'none') closeAccount(); });
    document.querySelectorAll('.open-account').forEach(b => b.addEventListener('click', () => openAccount(b.dataset.new === '1')));
    $('account-close').addEventListener('click', closeAccount);
    $('account-modal').addEventListener('click', (e) => { if (e.target === $('account-modal')) closeAccount(); });
    $('account-show').addEventListener('click', () => reveal($('account-pass').type === 'password'));
    $('history-list').addEventListener('click', (e) => {
      const go = e.target.closest('[data-open]'), x = e.target.closest('[data-remove]');
      if (go) { close(); H().open(go.dataset.open); }
      if (x && window.confirm('Delete this trip from your history?')) H().remove([x.dataset.remove]);
    });
    $('history-clear').addEventListener('click', () => { if (window.confirm('Delete your whole history? This cannot be undone.')) H().remove(H().list().map(t => t.id)); });
    $('account-form').addEventListener('submit', (e) => { e.preventDefault(); submit(); });
    $('account-switch').addEventListener('click', () => mode(!making));
    $('account-signout').addEventListener('click', signOut);
    $('account-delete').addEventListener('click', removeAccount);
    making = !read(KNOWN, 0); // new people see the new account form first
    paint();
    if (me) sync().catch(() => {});
    window.addEventListener('storage', (e) => { if (e.key === SESSION && Boolean(e.newValue) !== Boolean(me)) location.reload(); }); // signed in or out in another tab
  });
  window.Account = { forget: () => { forget(); paint(); }, user: () => me && { id: me.id, name: me.name }, token, open: openAccount };
})();
