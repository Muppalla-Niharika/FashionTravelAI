/* ==========================================================================
   Trip group: one person makes a code, friends join with it, everyone chats.
   No account is needed. Each person gets a secret key, kept on their device;
   the database answers only to that key, so a group stays between its members.
   ========================================================================== */
(function () {
  const URL_ = 'https://qqdecwtpazrzetxefidt.supabase.co/rest/v1/rpc/', KEY = 'sb_publishable_kaDfrg96hyANytjCtPnwjg_cZoPbduv';
  const STORE = 'ftai_group_v1';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const load = () => { try { return JSON.parse(localStorage.getItem(STORE)); } catch (e) { return null; } };
  let mine = load(); // { key, seen }
  let group = null, msgs = [], timer = 0, busy = null, misses = 0;
  const save = () => { try { if (mine) localStorage.setItem(STORE, JSON.stringify(mine)); else localStorage.removeItem(STORE); } catch (e) { /* private window */ } };
  const isOpen = () => $('group-modal').style.display !== 'none';

  const WORDS = {
    bad_input: 'Please fill in every box.', slow_down: 'That is a lot at once. Please wait a little and try again.',
    wrong_code: 'We could not find a group with this code. Please check it.', full: 'This group is full.',
    name_taken: 'Someone in this group already has this name. Please use another one.',
    not_in: 'You are not in this group any more.', not_allowed: 'Only the person who made the group can do that.',
    offline: 'We could not reach the server. Please check your internet.'
  };
  const note = (text) => { const m = $('group-msg'); m.textContent = text || ''; if (text && isOpen()) m.scrollIntoView({ block: 'nearest' }); };

  async function call(name, body) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000);
    let data = null;
    try {
      const res = await fetch(URL_ + name, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: stop.signal });
      data = res.ok ? await res.json() : null;
    } catch (e) { data = null; } finally { clearTimeout(t); }
    if (!data || data.error) throw Object.assign(new Error('refused'), { code: (data && data.error) || 'offline' });
    return data;
  }

  /* ---------- What is on screen ---------- */
  function paintFrame() {
    const inside = Boolean(mine && group);
    $('group-start').hidden = Boolean(mine);
    $('group-room').hidden = !inside;
    $('group-title').textContent = inside ? group.name : 'Plan with friends';
    if (!inside) return;
    $('group-code').textContent = `${group.code.slice(0, 4)} ${group.code.slice(4)}`;
    $('group-count').textContent = `${group.members.length} of ${group.size} people are here`;
    $('group-people').innerHTML = group.members.map(m => `<li>${esc(m.name)}${m.id === group.me ? ' (you)' : ''}${group.host && m.id !== group.me ? `<button type="button" class="trip-x" data-out="${m.id}" aria-label="Remove ${esc(m.name)}">×</button>` : ''}</li>`).join('');
    $('group-end').hidden = !group.host;
    $('group-trip').hidden = !(window.TripHistory && window.TripHistory.list().length);
  }
  const clock = (iso) => { const d = new Date(iso), t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? t : `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })}, ${t}`; };
  function paintChat() {
    const box = $('group-chat'), low = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
    const who = new Map(group.members.map(m => [m.id, m.name]));
    box.innerHTML = msgs.length ? msgs.map(m => `<li class="${m.by === group.me ? 'mine' : ''}"><span class="by">${m.by === group.me ? 'You' : esc(who.get(m.by) || '')} <time>${esc(clock(m.at))}</time></span><p>${esc(m.body)}</p></li>`).join('')
      : '<li class="quiet">No messages yet. Where do you want to go, and what do you want to do there?</li>';
    if (low) box.scrollTop = box.scrollHeight;
  }
  function badge() {
    const n = group && mine ? msgs.filter(m => m.by !== group.me && m.id > (mine.seen || 0)).length : 0;
    document.querySelectorAll('.open-group').forEach(b => { b.textContent = b.dataset.label + (n ? ` (${n > 99 ? '99+' : n} new)` : ''); });
  }

  /* ---------- Reading the group ---------- */
  function lost() { mine = null; group = null; msgs = []; save(); clearTimeout(timer); paintFrame(); badge(); }
  function read(all) {
    if (!mine) return Promise.resolve();
    if (busy) return all ? busy.then(() => read(true)) : busy;
    const key = mine.key;
    busy = (async () => {
      const before = group && group.members.map(m => m.id).join();
      let d = await call('group_read', { p_key: key, p_after: all || !msgs.length ? 0 : msgs[msgs.length - 1].id });
      if (!mine || mine.key !== key) return;
      if (all) msgs = [];
      else if (before !== d.members.map(m => m.id).join() && msgs.length) { d = await call('group_read', { p_key: key, p_after: 0 }); msgs = []; } // someone left, and their messages went too
      if (!mine || mine.key !== key) return;
      const fresh = d.messages.length || !msgs.length || before !== d.members.map(m => m.id).join();
      group = d; msgs = msgs.concat(d.messages).slice(-400); misses = 0;
      paintFrame();
      if (fresh) paintChat();
      if (isOpen() && !document.hidden && msgs.length && mine.seen !== msgs[msgs.length - 1].id) { mine.seen = msgs[msgs.length - 1].id; save(); }
      badge();
    })().catch(e => {
      if (e.code === 'not_in') { if (mine && mine.key === key) { lost(); note(WORDS.not_in); } return; }
      misses++; if (misses === 2 && isOpen()) note(WORDS.offline);
    }).finally(() => { busy = null; });
    return busy;
  }
  // Looks for new messages only while the window is open and on screen
  function keepReading() {
    clearTimeout(timer);
    if (!mine || !isOpen() || document.hidden) return;
    timer = setTimeout(() => read().then(() => { if (!misses && $('group-msg').textContent === WORDS.offline) note(''); keepReading(); }), misses ? 10000 : 3500);
  }

  /* ---------- Buttons ---------- */
  async function enter(job, btn) {
    btn.disabled = true; note('One moment');
    try {
      const d = await job();
      mine = { key: d.key, seen: 0 }; group = null; msgs = []; save(); note('');
      await read(true); paintFrame();
      if (group) { paintChat(); $('group-chat').scrollTop = 1e6; $('group-text').focus({ preventScroll: true }); } else note(WORDS.offline);
      keepReading();
    } catch (e) { note(WORDS[e.code] || WORDS.offline); } finally { btn.disabled = false; }
  }
  const val = (id) => $(id).value.trim();
  function make() {
    const size = Number($('group-size').value);
    if (!val('group-me')) { note('Please type your name.'); $('group-me').focus(); return; }
    if (!Number.isInteger(size) || size < 2 || size > 20) { note('A group can have 2 to 20 people.'); $('group-size').focus(); return; }
    enter(() => call('group_create', { p_name: val('group-name') || 'Our trip', p_size: size, p_who: val('group-me') }), $('group-make'));
  }
  function join() {
    if (!val('group-me')) { note('Please type your name.'); $('group-me').focus(); return; }
    if (val('group-enter').replace(/[^a-z0-9]/gi, '').length !== 8) { note('The code has 8 letters and numbers.'); $('group-enter').focus(); return; }
    enter(() => call('group_join', { p_code: val('group-enter'), p_who: val('group-me') }), $('group-join'));
  }
  async function say(text) {
    if (!text) return false;
    try { await call('group_say', { p_key: mine.key, p_text: text }); } catch (e) { if (e.code === 'not_in') lost(); note(WORDS[e.code] || WORDS.offline); return false; }
    note(''); $('group-chat').scrollTop = 1e6;
    if (busy) await busy;
    await read(); $('group-chat').scrollTop = 1e6;
    return true;
  }
  async function send() {
    const box = $('group-text'), go = $('group-send'), text = box.value.trim();
    if (!text || go.disabled) return;
    go.disabled = true;
    if (await say(text)) box.value = '';
    go.disabled = false; box.focus({ preventScroll: true });
  }
  async function shareTrip() {
    const t = window.TripHistory.list()[0], day = window.WeatherService.formatShortDate, b = $('group-trip');
    if (!t) return;
    const plans = [...new Set((t.data.activities || []).map(a => String(a).replace(/[-_]/g, ' ')))].slice(0, 6).join(', ');
    b.disabled = true;
    await say(`My trip idea: ${t.name}, ${day(t.from)} to ${day(t.to)}.${plans ? ` Plans: ${plans}.` : ''}`.slice(0, 500));
    b.disabled = false;
  }
  async function invite() {
    const link = `${location.origin}${location.pathname}#group=${group.code}`, text = `Join our trip group "${group.name}". The code is ${group.code}.`;
    try {
      if (navigator.share) { await navigator.share({ title: 'FashionTravelAI', text, url: link }); return; }
      await navigator.clipboard.writeText(`${text} ${link}`); note('Copied. Paste it in a message to your friends.');
    } catch (e) { if (e.name !== 'AbortError') note(`Send your friends this code: ${group.code}`); }
  }
  async function leave(end) {
    if (!window.confirm(end ? 'End this group for everyone? All its messages are deleted.' : 'Leave this group? Your messages in it are deleted.')) return;
    try { await call('group_leave', { p_key: mine.key, p_end: end }); lost(); note(end ? 'The group has ended.' : 'You left the group.'); } catch (e) { note(WORDS[e.code] || WORDS.offline); }
  }
  async function putOut(id) {
    const m = group.members.find(x => x.id === id);
    if (!m || !window.confirm(`Remove ${m.name}? Their messages are deleted too.`)) return;
    try { await call('group_remove', { p_key: mine.key, p_member: id }); await read(true); } catch (e) { note(WORDS[e.code] || WORDS.offline); }
  }

  let from = null;
  async function open(e) {
    from = e && e.currentTarget && e.currentTarget.classList ? e.currentTarget : null;
    note(''); paintFrame(); $('group-modal').style.display = 'flex';
    $('group-close').focus({ preventScroll: true });
    if (mine) { if (!group) note('Opening your group'); await read(true); if (group) { note(''); $('group-chat').scrollTop = 1e6; } else if (mine) note(WORDS.offline); keepReading(); }
  }
  function close() { $('group-modal').style.display = 'none'; clearTimeout(timer); if (from && from.offsetParent) from.focus({ preventScroll: true }); }

  function fromLink() {
    const m = /^#group=([A-Za-z0-9]{8})$/.exec(location.hash);
    if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    open().then(() => {
      if (mine && group && group.code !== m[1].toUpperCase()) { note('You are already in a group on this device. Leave it first to join another one.'); return; }
      if (!mine) { $('group-enter').value = m[1].toUpperCase(); $('group-me').focus({ preventScroll: true }); note('Type your name, then press Join.'); }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!$('group-modal')) return;
    document.querySelectorAll('.open-group').forEach(b => { b.dataset.label = b.textContent.trim(); b.addEventListener('click', open); });
    $('group-close').addEventListener('click', close);
    $('group-modal').addEventListener('click', (e) => { if (e.target === $('group-modal')) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) close(); });
    $('group-make').addEventListener('click', make);
    $('group-join').addEventListener('click', join);
    $('group-enter').addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
    $('group-say').addEventListener('submit', (e) => { e.preventDefault(); send(); });
    $('group-trip').addEventListener('click', shareTrip);
    $('group-invite').addEventListener('click', invite);
    $('group-leave').addEventListener('click', () => leave(false));
    $('group-end').addEventListener('click', () => leave(true));
    $('group-people').addEventListener('click', (e) => { const x = e.target.closest('[data-out]'); if (x) putOut(Number(x.dataset.out)); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && isOpen()) read().then(keepReading); });
    window.addEventListener('hashchange', fromLink);
    fromLink();
    if (mine && !isOpen()) read();
  });
  window.TripGroup = { forget: () => { if (mine) call('group_leave', { p_key: mine.key, p_end: false }).catch(() => {}); lost(); } };
})();
