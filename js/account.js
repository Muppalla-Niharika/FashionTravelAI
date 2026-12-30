/* ==========================================================================
   Trip history, and an optional account that carries it to any phone.
   Without an account everything stays on this device. Photos never leave it.
   The key below is meant to be public: the database only lets each person
   read and change their own trips.
   ========================================================================== */
(function () {
  let ON = false; // the sign-in part shows only when the server is awake and takes new accounts
  const URL_ = 'https://qqdecwtpazrzetxefidt.supabase.co', KEY = 'sb_publishable_kaDfrg96hyANytjCtPnwjg_cZoPbduv';
  const SESSION = 'ftai_account_v1', GONE = 'ftai_trips_gone_v1';
  const $ = (id) => document.getElementById(id);
  const read = (k, or) => { try { return JSON.parse(localStorage.getItem(k)) || or; } catch (e) { return or; } };
  const write = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private window */ } };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  let me = read(SESSION, null), renewing = null, syncing = null, making = false;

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
    me = { access: d.access_token, refresh: d.refresh_token, until: Date.now() + (d.expires_in || 3600) * 1000, id: d.user.id, email: d.user.email };
    write(SESSION, me);
  }
  function forget() { me = null; write(SESSION, null); write(GONE, null); lookForServer(); }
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
    $('account-out').hidden = !ON || Boolean(me);
    $('account-in').hidden = !me;
    if (me) $('account-email').textContent = me.email;
    $('history-note').textContent = me ? 'Saved in your account. Sign in on any phone or laptop to see it.' : 'Saved in this browser on this device.';
  }
  let asked = false;
  async function lookForServer() {
    if (ON || asked) return;
    asked = true;
    try { const s = await call('/auth/v1/settings'); ON = Boolean(s && s.external && s.external.email && s.mailer_autoconfirm && !s.disable_signup); } catch (e) { asked = false; }
    paint();
  }
  function open() { paint(); lookForServer(); $('history-modal').style.display = 'flex'; $('history-close').focus({ preventScroll: true }); if (me) sync().catch(e => note(say(e))); }
  function close() { $('history-modal').style.display = 'none'; note(''); }
  const note = (text) => { $('account-msg').textContent = text || ''; };
  async function submit() {
    const email = $('account-mail').value.trim(), pass = $('account-pass').value, go = $('account-go');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { note('Please type your full email address.'); return; }
    if (pass.length < 8) { note('The password needs at least 8 letters or numbers.'); return; }
    go.disabled = true; note(making ? 'Making your account' : 'Signing in');
    try {
      const d = await call(making ? '/auth/v1/signup' : '/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password: pass } });
      if (!d.access_token) { note('Please open the link in the email we sent you, then sign in.'); return; }
      remember(d); $('account-pass').value = ''; note(''); paint();
      await sync();
    } catch (e) { note(say(e)); } finally { go.disabled = false; }
  }
  async function signOut() {
    note('Signing out');
    try { await sync(); } catch (e) { if (!window.confirm('We could not save your newest changes to your account. Sign out anyway?')) { note(''); return; } }
    if (me) call('/auth/v1/logout?scope=local', { method: 'POST', token: me.access }).catch(() => {});
    forget(); H().replace([]); note('You are signed out. Your trips are safe in your account.'); paint();
  }
  async function removeAccount() {
    if (!window.confirm('Delete your account and every trip in it? This cannot be undone.')) return;
    try { await call('/rest/v1/rpc/delete_my_account', { method: 'POST', token: await token(), body: {} }); forget(); H().replace([]); note('Your account and trips are deleted.'); paint(); } catch (e) { note(say(e)); }
  }
  function mode(m) { making = m; $('account-go').textContent = m ? 'Make my account' : 'Sign in'; $('account-switch').textContent = m ? 'I already have an account' : 'Make a new account'; $('account-pass').autocomplete = m ? 'new-password' : 'current-password'; note(''); }

  document.addEventListener('DOMContentLoaded', () => {
    if (!$('history-modal')) return;
    document.querySelectorAll('.open-history').forEach(b => b.addEventListener('click', open));
    $('history-close').addEventListener('click', close);
    $('history-modal').addEventListener('click', (e) => { if (e.target === $('history-modal')) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('history-modal').style.display !== 'none') close(); });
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
    paint();
    if (me) sync().catch(() => {});
  });
  window.Account = { forget: () => { forget(); paint(); } };
})();
