/* ==========================================================================
   Trip groups: someone who is signed in makes a group and gets a code, friends
   sign in and join with it, everyone chats. Up to 15 groups for one person.
   The database checks who is asking, so a group stays between its members.
   ========================================================================== */
(function () {
  const URL_ = 'https://qqdecwtpazrzetxefidt.supabase.co/rest/v1/rpc/', KEY = 'sb_publishable_kaDfrg96hyANytjCtPnwjg_cZoPbduv';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  let list = [], most = 15, here = null, group = null, msgs = [], timer = 0, busy = null, misses = 0;
  const user = () => (window.Account ? window.Account.user() : null);
  const isOpen = () => $('group-modal').style.display !== 'none';

  const WORDS = {
    bad_input: 'Please fill in every box.', slow_down: 'That is a lot at once. Please wait a little and try again.',
    wrong_code: 'We could not find a group with this code. Please check it.', full: 'This group is full.',
    too_many: 'You are in 15 groups already. Leave or delete one to get space for a new one.', signed_out: 'Please sign in first.',
    not_in: 'You are not in this group any more.', not_allowed: 'Only the person who made the group can do that.',
    offline: 'We could not reach the server. Please check your internet.'
  };
  const note = (text) => { const m = $(isOpen() ? 'group-msg' : 'crew-msg'); m.textContent = text || ''; if (text && isOpen()) m.scrollIntoView({ block: 'nearest' }); };

  async function call(name, body) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000);
    let data = null;
    try {
      const token = await window.Account.token();
      const res = await fetch(URL_ + name, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: stop.signal });
      data = res.ok ? await res.json() : null;
    } catch (e) { data = e.status === 401 || e.status === 400 ? { error: 'signed_out' } : null; } finally { clearTimeout(t); }
    if (!data || data.error) throw Object.assign(new Error('refused'), { code: (data && data.error) || 'offline' });
    return data;
  }

  /* ---------- What is on screen ---------- */
  function paintFrame() {
    const inside = Boolean(here && group);
    $('group-start').hidden = Boolean(here);
    $('group-room').hidden = !inside;
    $('group-title').textContent = inside ? group.name : (here ? 'Your group' : 'Make a new group');
    if (!inside) return;
    $('group-code').textContent = `${group.code.slice(0, 4)} ${group.code.slice(4)}`;
    $('group-count').textContent = `${group.members.length} of ${group.size} people are here`;
    $('group-people').innerHTML = group.members.map(m => `<li>${esc(m.name)}${m.id === group.me ? ' (you)' : ''}${group.host && m.id !== group.me ? `<button type="button" class="trip-x" data-out="${m.id}" aria-label="Remove ${esc(m.name)}">×</button>` : ''}</li>`).join('');
    $('group-end').hidden = !group.host;
    $('group-trip').hidden = !(window.TripHistory && window.TripHistory.list().length);
  }
  // The groups on the first page
  function paintHome() {
    const u = user();
    $('crew-words').textContent = u ? `Hi ${u.name}. Make a group, send your friends its code, and chat about where to go and what to do. When the trip is over, delete the group.`
      : 'Make a group, send your friends its code, and chat about where to go and what to do. ';
    $('crew-mine').hidden = !u || !list.length;
    $('crew-count').textContent = `${list.length} of ${most}`;
    $('crew-list').innerHTML = list.map(g => `<li><button type="button" data-group="${esc(g.id)}"><strong>${esc(g.name)}</strong><span>${g.people} of ${g.size} people${g.unread ? `, <b>${g.unread > 99 ? '99+' : g.unread} new</b>` : ''}</span></button></li>`).join('');
  }
  async function fetchList() {
    if (!user()) { list = []; paintHome(); return; }
    try { const d = await call('crew_list', {}); list = d.groups; most = d.most; paintHome(); } catch (e) { /* the next look will find them */ }
  }
  const clock = (iso) => { const d = new Date(iso), t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? t : `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })}, ${t}`; };
  function paintChat() {
    const box = $('group-chat'), low = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
    const who = new Map(group.members.map(m => [m.id, m.name]));
    box.innerHTML = msgs.length ? msgs.map(m => `<li class="${m.by === group.me ? 'mine' : ''}"><span class="by">${m.by === group.me ? 'You' : esc(who.get(m.by) || '')} <time>${esc(clock(m.at))}</time></span><p>${esc(m.body)}</p></li>`).join('')
      : '<li class="quiet">No messages yet. Where do you want to go, and what do you want to do there?</li>';
    if (low) box.scrollTop = box.scrollHeight;
  }

  /* ---------- Reading the group ---------- */
  function lost() { here = null; group = null; msgs = []; clearTimeout(timer); $('group-modal').style.display = 'none'; fetchList(); }
  function read(all) {
    if (!here) return Promise.resolve();
    if (busy) return all ? busy.then(() => read(true)) : busy;
    const id = here;
    busy = (async () => {
      const before = group && group.members.map(m => m.id).join();
      let d = await call('crew_read', { p_group: id, p_after: all || !msgs.length ? 0 : msgs[msgs.length - 1].id });
      if (here !== id) return;
      if (all) msgs = [];
      else if (before !== d.members.map(m => m.id).join() && msgs.length) { d = await call('crew_read', { p_group: id, p_after: 0 }); msgs = []; } // someone left, and their messages went too
      if (here !== id) return;
      const fresh = all || d.messages.length || !msgs.length || before !== d.members.map(m => m.id).join();
      group = d; msgs = msgs.concat(d.messages).slice(-400); misses = 0;
      paintFrame();
      if (fresh) paintChat();
    })().catch(e => {
      if (e.code === 'not_in') { if (here === id) { lost(); note(WORDS.not_in); } return; }
      misses++; if (misses === 2 && isOpen()) note(WORDS[e.code] || WORDS.offline);
    }).finally(() => { busy = null; });
    return busy;
  }
  // Looks for new messages only while the window is open and on screen
  function keepReading() {
    clearTimeout(timer);
    if (!here || !isOpen() || document.hidden) return;
    timer = setTimeout(() => read().then(() => { if (!misses && $('group-msg').textContent === WORDS.offline) note(''); keepReading(); }), misses ? 10000 : 3500);
  }

  /* ---------- Buttons ---------- */
  const val = (id) => $(id).value.trim();
  async function enter(job, btn) {
    btn.disabled = true; note('One moment');
    try {
      const d = await job();
      note(''); await fetchList(); await openGroup(d.id);
      return true;
    } catch (e) { note(WORDS[e.code] || WORDS.offline); return false; } finally { btn.disabled = false; }
  }
  function make() {
    const size = Number($('group-size').value);
    if (!Number.isInteger(size) || size < 2 || size > 20) { note('A group can have 2 to 20 people.'); $('group-size').focus(); return; }
    enter(() => call('crew_create', { p_name: val('group-name') || 'Our trip', p_size: size, p_who: user().name }), $('group-make')).then(ok => { if (ok) $('group-name').value = ''; });
  }
  function join() {
    if (val('group-enter').replace(/[^a-z0-9]/gi, '').length !== 8) { note('The code has 8 letters and numbers.'); $('group-enter').focus(); return; }
    if (!user()) { window.Account.open(true, join, 'Make an account or sign in, and you join the group straight after.'); return; }
    enter(() => call('crew_join', { p_code: val('group-enter'), p_who: user().name }), $('group-join')).then(ok => { if (ok) $('group-enter').value = ''; });
  }
  function startNew() {
    if (!user()) { window.Account.open(true, startNew, 'Make an account or sign in first. Then you can make a group.'); return; }
    note('');
    if (list.length >= most) { note(WORDS.too_many); return; }
    here = null; group = null; msgs = []; show(); paintFrame(); $('group-name').focus({ preventScroll: true });
  }
  async function say(text) {
    if (!text) return false;
    try { await call('crew_say', { p_group: here, p_text: text }); } catch (e) { if (e.code === 'not_in') lost(); note(WORDS[e.code] || WORDS.offline); return false; }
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
    if (!window.confirm(end ? 'Delete this group for everyone? All its messages are deleted too.' : 'Leave this group? Your messages in it are deleted.')) return;
    try { await call('crew_leave', { p_group: here, p_end: end }); lost(); note(end ? 'The group is deleted.' : 'You left the group.'); } catch (e) { note(WORDS[e.code] || WORDS.offline); }
  }
  async function putOut(id) {
    const m = group.members.find(x => x.id === id);
    if (!m || !window.confirm(`Remove ${m.name}? Their messages are deleted too, and the group gets a new code.`)) return;
    try { await call('crew_remove', { p_group: here, p_member: id }); await read(true); } catch (e) { note(WORDS[e.code] || WORDS.offline); }
  }

  let from = null;
  function show() { from = document.activeElement; $('group-modal').style.display = 'flex'; $('group-msg').textContent = ''; }
  async function openGroup(id) {
    here = id; group = null; msgs = []; misses = 0;
    if (!isOpen()) show();
    paintFrame(); note('Opening your group');
    await read(true);
    if (group) { note(''); $('group-chat').scrollTop = 1e6; $('group-close').focus({ preventScroll: true }); } else if (here) note(WORDS.offline);
    keepReading();
  }
  function close() { $('group-modal').style.display = 'none'; clearTimeout(timer); here = null; group = null; msgs = []; fetchList(); if (from && from.offsetParent) from.focus({ preventScroll: true }); }

  function fromLink() {
    const m = /^#group=([A-Za-z0-9]{8})$/.exec(location.hash);
    if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    $('group-enter').value = m[1].toUpperCase();
    $('trip-groups').scrollIntoView();
    join();
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!$('group-modal')) return;
    $('group-close').addEventListener('click', close);
    $('group-modal').addEventListener('click', (e) => { if (e.target === $('group-modal')) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) close(); });
    $('group-start').addEventListener('submit', (e) => { e.preventDefault(); make(); });
    $('crew-join').addEventListener('submit', (e) => { e.preventDefault(); join(); });
    $('crew-new').addEventListener('click', startNew);
    $('plan-chat-btn').addEventListener('click', () => { // from the outfits page: straight into the only group, or to the list
      if (list.length === 1) { openGroup(list[0].id); return; }
      window.PlannerEngine.close(); setTimeout(() => $('trip-groups').scrollIntoView(), 60);
    });
    $('crew-list').addEventListener('click', (e) => { const g = e.target.closest('[data-group]'); if (g) { note(''); openGroup(g.dataset.group); } });
    $('group-say').addEventListener('submit', (e) => { e.preventDefault(); send(); });
    $('group-trip').addEventListener('click', shareTrip);
    $('group-invite').addEventListener('click', invite);
    $('group-leave').addEventListener('click', () => leave(false));
    $('group-end').addEventListener('click', () => leave(true));
    $('group-people').addEventListener('click', (e) => { const x = e.target.closest('[data-out]'); if (x) putOut(Number(x.dataset.out)); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (isOpen()) read().then(keepReading); else fetchList(); });
    window.addEventListener('ftai:account', () => { if (!user() && isOpen()) lost(); else fetchList(); });
    window.addEventListener('hashchange', fromLink);
    setInterval(() => { if (!document.hidden && !isOpen() && user() && list.length) fetchList(); }, 45000);
    paintHome(); fetchList(); fromLink();
    try { localStorage.removeItem('ftai_group_v1'); } catch (e) { /* private window */ }
  });
})();
