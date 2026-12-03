/* LayerGryph Chore Chart: the app (screens, sheets, actions). Maths in engine.js (tested), storage in store.js,
 * the example family in starter-data.js. Logic: SPEC.md (owner approved 2026-12-02). Draft 1: two Home structures
 * (?ui=a one ranked list, ?ui=b a card per kid) and three looks. */
(function () {
  'use strict';
  const APP_BUILD = '8';
  const E = window.CCEngine, S = window.CCStore, LG = window.LG;
  const $ = s => document.querySelector(s), app = $('#app');
  const esc = LG.esc, uid = LG.uid, toast = LG.toast, openSheet = LG.openSheet, closeSheet = LG.closeSheet;
  const qp = LG.params;
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const t = qp.get('today'); if (t && /^\d{4}-\d\d-\d\d$/.test(t)) return t; const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const cur = () => (state.settings.currency || '$');
  const M = c => { const neg = c < 0, v = Math.abs(c); return (neg ? '−' : '') + cur() + Math.floor(v / 100).toLocaleString() + '.' + pad(v % 100); };
  const parseMoney = v => { const s = String(v == null ? '' : v).replace(/[^0-9.]/g, ''); return s === '' || isNaN(+s) ? null : Math.round(+s * 100); };
  const dayLabel = d => { const n = E.diffDays(today(), d); return n === 0 ? 'Today' : n === -1 ? 'Yesterday' : n === 1 ? 'Tomorrow' : `${DAYS[E.dow(d)]} ${+d.slice(5, 7)}/${+d.slice(8, 10)}`; };
  const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
  const CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M12 8v4.5l3 2"/></svg>';
  const BACK = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
  const ICONS = ['🛏️', '🍽️', '🗑️', '👕', '🧸', '🐈', '🐕', '🪴', '🍴', '🧹', '📚', '🎹', '🚗', '🍂', '🧺', '🦷', '🛁', '⭐'];

  let state = null, view = { tab: 'home', kid: null };

  // ---------- data ----------
  const K = id => state.kids.find(k => k.id === id);
  const C = id => state.chores.find(c => c.id === id);
  const kidColor = k => `var(--k${(k.color || 0) % 8})`;
  const inkOn = k => `var(--k${(k.color || 0) % 8}i)`;   // each look sets the readable text colour for every kid colour, light and dark
  // a kid's own photo (owner 2026-12-03: more personal for kids), else their letter on their colour
  const av = (k, cls = '') => k.photo && /^data:image\/(jpeg|png|webp);base64,/.test(k.photo)
    ? `<img class="av photo ${cls}" src="${k.photo}" alt="" style="border-color:${kidColor(k)}">`
    : `<span class="av ${cls}" style="background:${kidColor(k)};color:${inkOn(k)}" aria-hidden="true">${esc(k.name.slice(0, 1).toUpperCase())}</span>`;
  function readPhoto(file) {   // cropped square, shrunk to 320px JPEG, kept only on this phone (same as the Gift Tracker)
    return new Promise((res, rej) => { const fr = new FileReader(); fr.onerror = rej; fr.onload = () => { const img = new Image(); img.onerror = rej; img.onload = () => {
      const n = 320, c = document.createElement('canvas'); c.width = c.height = n; const sq = Math.min(img.width, img.height);
      c.getContext('2d').drawImage(img, (img.width - sq) / 2, (img.height - sq) / 2, sq, sq, 0, 0, n, n); res(c.toDataURL('image/jpeg', .82)); }; img.src = fr.result; }; fr.readAsDataURL(file); });
  }
  const photoPick = (k, cls) => `<label class="photopick" aria-label="${k.photo ? 'Change' : 'Add'} ${esc(k.name)}'s photo">${av(k, cls)}<span class="cam" aria-hidden="true">📷</span><input type="file" accept="image/*" data-photo="${k.id}"></label>`;
  function upgrade(s) {
    s.settings = { weekStart: 0, payday: 6, needOk: true, pin: '', currency: '$', theme: 'auto', ...(s.settings || {}) };
    for (const k of ['kids', 'chores', 'ticks', 'extras', 'money']) s[k] = s[k] || [];
    return s;
  }
  // the example family: keeps the chosen look and light/dark; remembers the build so a newer app refreshes it with the latest examples
  const demoState = () => { const d = upgrade(window.CC_DEMO(today(), E)); d.settings = { ...d.settings, theme: state ? state.settings.theme : 'auto', skin: state ? state.settings.skin : undefined, demoBuild: APP_BUILD }; return d; };
  function startOver() {   // owner 2026-12-03: always a way to wipe the phone, or swap in the example family
    closeSheet(); openSheet(`<h2>Start over?</h2><p class="note">${state.settings.demo ? 'This removes the example family.' : 'This erases every kid, chore and payment on this phone. Save a backup first if you might want it back.'}</p>
      <button class="btn danger" data-so="erase">${state.settings.demo ? 'Remove the example family' : 'Erase everything'}</button><button class="btn" data-so="demo">${state.settings.demo ? 'Reload a fresh example family' : 'Erase and load the example family'}</button><button class="btn" data-so="no">Keep it</button>`, sh => { sh.onclick = async e => { const b = e.target.closest('[data-so]'); if (!b) return; const w = b.dataset.so; closeSheet();
      if (w === 'no') return settingsSheet();
      const keep = { theme: state.settings.theme, skin: state.settings.skin };
      if (w === 'erase') { state = upgrade({ ...S.blank(), settings: { ...S.blank().settings, ...keep } }); await S.save(state); view = { tab: 'home' }; render(); return toast('Everything erased. Fresh start!'); }
      state = demoState(); await S.save(state); view = { tab: 'home' }; render(); toast('Example family loaded'); }; });
  }
  async function commit(next, msg) {
    const before = state; state = next; await S.save(state); render();
    if (msg) toast(msg, async () => { state = before; await S.save(state); render(); toast('Undone'); });
  }
  const tickOf = (c, k, d) => state.ticks.find(t => t.chore === c && t.kid === k && t.date === d && t.status !== 'no');
  function setTick(choreId, kidId, d, by) {      // tap: none -> done (parent: OK'd; kid: waiting) ; done -> none
    const t = tickOf(choreId, kidId, d);
    const rest = state.ticks.filter(x => !(x.chore === choreId && x.kid === kidId && x.date === d));
    if (t) return { ...state, ticks: rest };
    const status = by === 'kid' && state.settings.needOk ? 'wait' : 'ok';
    return { ...state, ticks: [...rest, { chore: choreId, kid: kidId, date: d, by, status }] };
  }
  const TILES = ['bento', 'kyoto', 'torii', 'aizome'];
  let lookHref = null;
  function applyLook() {   // text colours on kid colours are measured, so redraw once a newly chosen look has loaded
    LG.applyTheme(state.settings.theme || 'auto', state.settings.skin);
    document.documentElement.toggleAttribute('data-tiles', TILES.includes(document.documentElement.dataset.skin));   // bento tile layout looks
    const link = document.getElementById('lg-theme'), href = link && link.getAttribute('href');
    if (link && href !== lookHref) { const first = lookHref === null; lookHref = href; link.addEventListener('load', () => render(), { once: true }); if (first && link.sheet) setTimeout(render, 0); }
  }

  // ---------- small pieces ----------
  function ring(pct, k) {
    const r = 22, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, pct));
    return `<span class="ring" role="img" aria-label="${Math.round(v * 100)}% done this week"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="${r}" fill="none" stroke="var(--line)" stroke-width="6"/><circle cx="26" cy="26" r="${r}" fill="none" stroke="${k ? kidColor(k) : 'var(--paid)'}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${c * v} ${c}"/></svg><b>${Math.round(v * 100)}%</b></span>`;
  }
  const payWhen = () => { const p = E.payEvery(state); return p === 'month' ? 'paid at the end of each month' : p === '2weeks' ? 'paid every 2 weeks' : `paid every ${DAYS_LONG[state.settings.payday]}`; };
  const PER = () => ({ week: 'a week', '2weeks': 'every 2 weeks', month: 'a month' }[E.payEvery(state)]);
  const choreLine = (c, x, k) => {
    const d = dueTxt(c, x && x.status, today()), late = d.startsWith('late');
    const pre = d ? `<span class="${late ? 'latet' : 'duet'}">${late ? '⏰ ' : ''}${d}</span> · ` : '';
    if (c.times) return pre + `${x && x.doneThisWeek || 0} of ${c.times} done this week`;
    const p = E.rateOn(c, today());
    if (k && k.plan === 'base') return pre + 'counts toward their allowance';
    return pre + (p ? `earns ${M(p)}` : 'no money, just a job');
  };
  // due by (owner 2026-12-03): optional time on a chore, optional date + time on a bonus chore. Reminder only, money rules unchanged.
  const fmtTime = hm => { if (!hm) return ''; const [h, m] = hm.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + pad(m) : ''} ${h < 12 ? 'am' : 'pm'}`; };
  const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const isLate = (date, hm, t) => !!hm && (date < t || (date === t && hm <= nowHM()));
  const byTime = (a, b) => ((C(a.chore).dueTime || '99') < (C(b.chore).dueTime || '99') ? -1 : 1);
  const dueTxt = (c, st, t) => !c.dueTime ? '' : !st && isLate(t, c.dueTime, t) ? `late, was due by ${fmtTime(c.dueTime)}` : `by ${fmtTime(c.dueTime)}`;
  const jobDue = x => { if (!x.dueDate) return ''; const late = x.status === 'open' && isLate(x.dueDate, x.dueTime || '23:59', today());
    return `${late ? 'late, was due' : 'due'} ${dayLabel(x.dueDate)}${x.dueTime ? ' by ' + fmtTime(x.dueTime) : ''}`; };
  const jobLate = x => x.status === 'open' && !!x.dueDate && isLate(x.dueDate, x.dueTime || '23:59', today());
  function streak(k) {   // the short consistency line shown on cards and lists; the chart is on the kid's page
    const c = E.consistency(state, k.id, today(), 8);
    if (c.run >= 2) return `🔥 ${c.run} good weeks in a row`;
    if (c.run === 1) return '👍 Last week was a good week';
    return c.best ? `Best: ${c.best} good week${c.best > 1 ? 's' : ''} in a row` : '';
  }
  function tickBtn(c, k, d, by = 'parent') {
    const t = tickOf(c.id, k.id, d), st = t ? t.status : '';
    const label = `${esc(c.name)} for ${esc(k.name)}: ${st === 'ok' ? 'done' : st === 'wait' ? 'waiting for your OK' : 'not done yet'}`;
    return `<button class="tick ${st}" data-tick="${c.id}" data-kid="${k.id}" data-d="${d}" data-by="${by}" aria-label="${label}">${st === 'wait' ? CLOCK : CHECK}</button>`;
  }
  function payBlock(t) {
    const items = E.home(state, t), pay = items.find(i => i.kind === 'payday');
    if (!pay || !pay.kids.length) return '';
    const isToday = pay.date === t;
    return `<div class="payday"><div class="t">💰 ${isToday ? 'Payday today' : `Payday was ${DAYS_LONG[E.dow(pay.date)]}`}</div>
      ${pay.kids.map(x => { const k = K(x.kid); return `<div class="payrow">${av(k)}<span class="nm">${esc(k.name)}</span><span class="owed">${M(x.owed)} owed</span><button class="btn primary slim" data-pay="${k.id}">Pay</button></div>`; }).join('')}</div>`;
  }
  function waitBlock(t) {
    const w = E.home(state, t).find(i => i.kind === 'waiting');
    if (!w) return '';
    return w.kids.map(x => { const k = K(x.kid); return `<div class="waitbox">${av(k)}<div class="tx"><b>${esc(k.name)} ticked ${x.n} chore${x.n > 1 ? 's' : ''}</b><span class="muted">Waiting for your OK before it pays</span></div><div class="wbtns"><button class="btn slim" data-review="${k.id}">Check each</button><button class="btn primary slim" data-okall="${k.id}">OK all</button></div></div>`; }).join('');
  }

  // ---------- screens ----------
  // layout C: a side bar like the Gift Tracker's (owner 2026-12-03): Today / Kids / Money, then one button per kid, Add and More at the bottom
  function renderRail() {
    let rail = document.getElementById('rail');
    if (window.CC_UI !== 'c') { if (rail) rail.remove(); return; }
    if (!rail) { rail = document.createElement('nav'); rail.id = 'rail'; rail.setAttribute('aria-label', 'Main'); document.body.insertBefore(rail, app);
      rail.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
        if (d.rt) view = { tab: d.rt }; else if (d.rk) view = { tab: 'kid', kid: d.rk }; else if (d.ra === 'add') return addSheet();
        scrollTo(0, 0); render(); }); }
    const svg = t => { const el = document.querySelector(`#tabs [data-tab="${t}"] svg`); return el ? el.outerHTML : ''; };
    const on = t => view.tab === t || (t === 'kids' && view.tab === 'kid' && !view.kid);
    const item = (t, label) => `<button class="r-i ${on(t) ? 'on' : ''}" data-rt="${t}" ${on(t) ? 'aria-current="page"' : ''}>${svg(t)}<span>${label}</span></button>`;
    const kids = state.kids.map(k => { const cur = view.tab === 'kid' && view.kid === k.id;
      const nw = state.ticks.filter(x => x.kid === k.id && x.status === 'wait').length + (state.extras || []).filter(x => x.kid === k.id && x.status === 'wait').length;
      return `<button class="r-k ${cur ? 'on' : ''}" data-rk="${k.id}" ${cur ? 'aria-current="page"' : ''} >${av(k)}${nw ? `<i class="r-dot" aria-hidden="true">${nw}</i>` : ''}<span class="r-nm">${esc(k.name)}</span>${nw ? `<span class="r-sr">, ${nw} waiting for your OK</span>` : ''}</button>`; }).join('');
    rail.innerHTML = item('home', 'Today') + item('kids', 'Kids') + item('money', 'Money') + (kids ? `<div class="r-sep" role="presentation"></div><div class="r-kids">${kids}</div>` : '')
      + `<div class="r-bot"><button class="r-add" data-ra="add" aria-label="Add">${document.getElementById('fab').innerHTML}</button>${item('more', 'More')}</div>`;
  }

  function render() {
    applyLook();
    renderRail();
    document.querySelectorAll('#tabs .tab').forEach(b => b.classList.toggle('on', b.dataset.tab === (view.tab === 'kid' ? 'kids' : view.tab)));
    if (!state.kids.length) return renderWelcome();
    ({ home: renderHome, kids: renderKids, kid: renderKid, money: renderMoney, more: renderMore }[view.tab] || renderHome)();
  }

  function renderWelcome() {
    app.innerHTML = `<div class="top"><div><h1>Chores &amp; pocket money</h1><div class="sub">Tick chores, see what each kid has earned, pay on payday.</div></div></div>
      <div class="card" style="padding:16px;margin-top:10px"><p class="note">Add your kids, pick their chores and how you pay them. Everything stays on this phone.</p>
      <button class="btn primary" data-act="addkid">Add your first kid</button><button class="btn" data-act="demo">Explore the example family</button></div>`;
  }

  function renderHome() {
    const t = today(), ui = window.CC_UI;
    const head = `<div class="top"><div><h1>${DAYS_LONG[E.dow(t)]}</h1><div class="sub">${new Date(t + 'T12:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}</div></div></div>`;
    const jobs = (state.extras || []).filter(x => x.status === 'open');
    const jobsBlock = jobs.length ? `<div class="sec">Bonus chores<button data-act="addjob">Add</button></div><div class="card">${jobs.map(x => `<div class="crow"><span class="ic">⭐</span><span class="nm">${esc(x.name)}<small>${x.dueDate ? `<span class="${jobLate(x) ? 'latet' : 'duet'}">${jobDue(x)}</span> · ` : ''}${x.kid ? `For ${esc(K(x.kid) ? K(x.kid).name : '')}` : 'Whoever does it first'} · +${M(x.pay)} bonus</small></span><button class="btn slim" data-claim="${x.id}">Done by…</button></div>`).join('')}</div>` : '';
    if (ui === 'a') {
      // structure A: one ranked list across the family
      const rows = state.kids.map(k => { const due = E.dueToday(state, k.id, t).sort(byTime); return due.length ? `<div class="sec">${esc(k.name)}${streak(k) ? `<span class="secst">${streak(k)}</span>` : ''}<button data-kid="${k.id}" data-open="kid">Open</button></div><div class="card">${due.map(x => { const c = C(x.chore); return `<div class="crow"><span class="ic">${c.icon || '⭐'}</span><span class="nm">${esc(c.name)}<small>${choreLine(c, x, k)}</small></span>${tickBtn(c, k, t)}</div>`; }).join('')}</div>` : ''; }).join('');
      app.innerHTML = head + demoBar() + payBlock(t) + waitBlock(t) + rows + jobsBlock;
      return;
    }
    // structure B (and C, the side bar): a card per kid
    const cards = state.kids.map(k => {
      const w = E.week(state, k.id, E.weekStart(t, state.settings.weekStart), t), tt = E.totals(state, k.id, t);
      const due = E.dueToday(state, k.id, t).sort(byTime);
      const bonusChips = (state.extras || []).filter(x => (x.status === 'open' && (!x.kid || x.kid === k.id)) || (x.status === 'wait' && x.kid === k.id)).map(x => `<button class="cchip bonus ${x.status === 'wait' ? 'wait' : ''}" data-xdone="${x.id}" data-kid="${k.id}"><span aria-hidden="true">⭐</span> ${esc(x.name)} +${M(x.pay)}${x.dueDate && x.status === 'open' ? `<small class="${jobLate(x) ? 'latet' : 'duet'}">${jobLate(x) ? '⏰ late' : (x.dueDate === t ? '' : DAYS[E.dow(x.dueDate)] + ' ') + (x.dueTime ? fmtTime(x.dueTime) : '')}</small>` : ''}<span class="r-sr">, bonus chore${x.dueDate ? ', ' + jobDue(x) : ''}${x.status === 'wait' ? ', waiting for your OK' : ''}</span></button>`).join('');
      const chips0 = due.map(x => { const c = C(x.chore), st = x.status || '', dt = dueTxt(c, st, t), late = dt.startsWith('late'); return `<button class="cchip ${st}${late ? ' late' : ''}" data-tick="${c.id}" data-kid="${k.id}" data-d="${t}" data-by="parent">${st === 'ok' ? CHECK.replace('<svg', '<svg width="16" height="16"') : st === 'wait' ? CLOCK.replace('<svg', '<svg width="16" height="16"') : '<span aria-hidden="true">○</span>'} ${esc(c.name)}${c.dueTime && !st ? `<small class="${late ? 'latet' : 'duet'}">${late ? '⏰ late' : fmtTime(c.dueTime)}</small>` : ''}<span class="r-sr">${dt ? ', ' + dt : ''}: ${st === 'ok' ? 'done' : st === 'wait' ? 'waiting for OK' : 'not done'}</span></button>`; }).join('');
      const chips = chips0 + bonusChips || '<span class="muted">Nothing due today</span>';
      const rate = w.due ? w.done / w.due : 1, nw = state.ticks.filter(x => x.kid === k.id && x.status === 'wait').length + (state.extras || []).filter(x => x.kid === k.id && x.status === 'wait').length;
      const wl = nw ? `<div class="kwait">${CLOCK.replace('<svg', '<svg width="18" height="18"')}<span>${nw} waiting for your OK</span><button class="btn slim" data-review="${k.id}">Check</button><button class="btn primary slim" data-okall="${k.id}">OK all</button></div>` : '';
      return `<div class="kcard"><div class="khead">${av(k, 'lg')}<div class="kname">${esc(k.name)}<small>${w.done} of ${w.due} done this week · <span class="hlt">${M(tt.owed)} owed</span></small></div>${ring(rate, k)}</div>
        <div class="kc"><span>Owed</span><b>${M(tt.owed)}</b></div><div class="kc"><span>This week</span><b>${w.done} of ${w.due}</b></div>
        ${streak(k) ? `<button class="kstreak" data-kid="${k.id}" data-open="kid">${streak(k)}<span aria-hidden="true">›</span></button>` : ''}<div class="chips">${chips}</div>${wl}<div class="kfoot"><button class="btn" data-handto="${k.id}">Hand to ${esc(k.name)}</button><button class="btn" data-kid="${k.id}" data-open="kid">Money &amp; jars</button></div></div>`;
    }).join('');
    app.innerHTML = head + demoBar() + payBlock(t) + cards;   // bonus chores show as chips in each kid's card
  }

  const demoBar = () => state.settings.demo && !qp.has('clean') ? `<div class="demobar"><span>👀 This is the example family. Try anything!</span><button class="btn slim" data-act="startover">Remove it</button></div>` : '';

  function renderKids() {
    const t = today();
    app.innerHTML = `<div class="top"><div><h1>Kids</h1><div class="sub">${state.kids.length} kid${state.kids.length > 1 ? 's' : ''} · ${payWhen()}</div></div><button class="btn slim" data-act="addkid">Add kid</button></div>
      <div class="card">${state.kids.map(k => { const tt = E.totals(state, k.id, t); return `<div class="row tap" data-kid="${k.id}" data-open="kid">${av(k)}<div style="flex:1"><b>${esc(k.name)}</b><div class="muted" style="font-size:13px">${planText(k)}</div>${streak(k) ? `<div class="lstreak">${streak(k)}</div>` : ''}</div><span class="owed">${M(Math.max(0, tt.owed))}</span></div>`; }).join('')}</div>`;
  }
  const planText = k => k.plan === 'base' ? `${M(k.base)} allowance ${PER()}` : k.plan === 'chores' ? 'Earns money for each chore' : `${M(k.base)} allowance ${PER()}${k.needs ? ` (if ${k.needs}% of chores done)` : ''} + paid chores`;

  function renderKid() {
    const k = K(view.kid); if (!k) { view = { tab: 'kids' }; return render(); }
    const t = today(), w = E.week(state, k.id, E.weekStart(t, state.settings.weekStart), t), tt = E.totals(state, k.id, t);
    const pp = E.payEvery(state) === 'week' ? w : (() => { const p = E.periodOf(state, t); return E.period(state, k.id, p.start, p.end, t); })();
    const baseTxt = { earned: 'allowance earned', missed: 'allowance missed', 'on track': 'allowance on track', pending: `needs ${k.needs}% done for allowance`, none: '' }[pp.baseStatus];
    const goal = k.goal && k.goal.amount ? `<div class="card goal"><b>Saving for ${esc(k.goal.name || 'a goal')}</b> <span class="muted">${M(Math.max(0, tt.save))} of ${M(k.goal.amount)}</span><div class="bar"><i style="width:${Math.min(100, Math.max(0, tt.save) / k.goal.amount * 100)}%"></i></div>${tt.save >= k.goal.amount ? '<p class="why">Goal reached! 🎉</p>' : ''}</div>` : '';
    const mine = state.chores.filter(c => (c.kids || []).includes(k.id));
    const hist = state.money.filter(m => m.kid === k.id).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 6);
    app.innerHTML = `<div class="top"><button class="btn slim" data-back aria-label="Back">${BACK}</button><button class="btn slim" data-editkid="${k.id}">Edit</button></div>
      <div class="bento"><div class="kidhead" style="background:${kidColor(k)};color:${inkOn(k)}">${photoPick(k, 'lg')}<div style="flex:1"><h1>${esc(k.name)}</h1><div class="meta">${planText(k)}</div></div>${ring(w.due ? w.done / w.due : 1)}</div>
      <div class="stat"><div class="pill"><div class="k">Owed now</div><div class="v"><span class="hlt">${M(tt.owed)}</span></div><div class="l">${tt.owed < 0 ? 'paid ahead' : 'earned, not paid yet'}</div></div>
        <div class="pill"><div class="k">This week</div><div class="v">${M(w.total)}</div><div class="l">${w.done} of ${w.due} chores done${baseTxt ? ` · ${baseTxt}` : ''}</div></div></div>
      ${tt.owed > 0 ? `<button class="btn primary" data-pay="${k.id}">Pay ${esc(k.name)} ${M(tt.owed)}</button>` : ''}
      <div class="jars"><div class="jar save"><span>Save</span><b>${M(tt.save)}</b></div><div class="jar spend"><span>Spend</span><b>${M(tt.spend)}</b></div><div class="jar give"><span>♥ Share</span><b>${M(tt.give)}</b></div></div>
      ${goal}
      ${consistencyBlock(k, t)}
      <div class="acts"><button data-money="bonus" data-kid="${k.id}"><span>⭐</span>Give bonus</button><button data-money="deduct" data-kid="${k.id}"><span>➖</span>Take away</button><button data-money="spent" data-kid="${k.id}"><span>🛍️</span>They spent</button><button data-handto="${k.id}"><span>📱</span>Hand over</button></div></div>
      <div class="sec">This week<span class="muted" style="text-transform:none;letter-spacing:0;font-weight:600">${M(w.chores)} from chores${w.jobs ? ` · ${M(w.jobs)} bonus chores` : ''}${w.bonus ? ` · ${M(w.bonus)} bonus` : ''}</span></div>
      <div class="card">${mine.map(c => { const l = w.lines.find(x => x.chore === c.id); return `<div class="crow tap" data-chore="${c.id}"><span class="ic">${c.icon || '⭐'}</span><span class="nm">${esc(c.name)}<small>${c.who === 'rotate' ? (E.rotationKid(state, c, w.ws) === k.id ? 'Their turn this week · ' : 'Not their turn this week · ') : ''}${c.times ? `${c.times}× a week` : (c.days || []).length === 7 ? 'Every day' : (c.days || []).map(d => DAYS[d]).join(' ')}${c.dueTime ? ` · by ${fmtTime(c.dueTime)}` : ''}</small></span><span class="muted">${l ? `${l.done}/${l.due}` : ''}</span></div>`; }).join('') || '<div class="empty">No chores yet</div>'}</div>
      <div class="sec">Money history</div><div class="card">${hist.map(mrow).join('') || '<div class="empty">Nothing yet</div>'}</div>`;
  }

  function consistencyBlock(k, t) {
    const c = E.consistency(state, k.id, t, 8);
    if (!c.weeks.length) return '';
    const bars = c.weeks.map(w => {
      const p = w.pct == null ? 0 : w.pct, hit = w.pct != null && w.pct * 100 >= c.target;
      const lab = `${+w.ws.slice(5, 7)}/${+w.ws.slice(8, 10)}`;
      return `<div class="cb${hit ? ' hit' : ''}${w.finished ? '' : ' now'}" title="${lab}: ${w.pct == null ? 'nothing due' : Math.round(p * 100) + '%'}"><i style="height:max(4px, calc(${p.toFixed(4)} * (100% - 18px)))"></i><span>${w.finished ? lab : 'now'}</span></div>`;
    }).join('');
    const msg = c.run >= 2 ? `<b>🔥 ${c.run} good weeks in a row!</b> They did ${c.target}% or more of their chores each week. Worth a bonus?` : c.run === 1 ? `<b>👍 Last week was a good week.</b> One more makes 2 in a row.` : `<b>Last week was under ${c.target}%.</b> A good week = ${c.target}% or more of their chores done.`;
    return `<div class="sec">How they're doing<span class="muted" style="text-transform:none;letter-spacing:0;font-weight:600">best: ${c.best} good week${c.best === 1 ? '' : 's'} in a row</span></div>
      <div class="card cons"><div class="tlabel">How they're doing · best ${c.best} in a row</div><div class="consrow top"><span>${msg}</span>${c.run >= 2 ? `<button class="btn primary slim" data-money="bonus" data-kid="${k.id}">Give a bonus</button>` : ''}</div><div class="cbars" role="img" aria-label="Chores done each week for the last ${c.weeks.length} weeks. A good week is ${c.target}% or more. ${c.run} good weeks in a row.">${bars}<b class="tline" style="bottom:calc(18px + ${c.target}% * (100% - 18px) / 100%)"></b></div>
      <p class="why conskey">Green = a good week. The dashed line is the ${c.target}% goal.</p></div>`;
  }

  function mrow(m) {
    const k = K(m.kid), plus = ['bonus'].includes(m.type), minus = ['deduct', 'spentSave', 'spentSpend', 'gave'].includes(m.type);
    return `<div class="mrow">${k ? av(k) : ''}<div class="tx"><b>${S.TYPE_NAME[m.type]}${m.note ? ` · ${esc(m.note)}` : ''}</b><small>${k ? esc(k.name) + ' · ' : ''}${dayLabel(m.date)}</small></div><span class="amt ${plus ? 'plus' : minus ? 'minus' : ''}">${minus ? '−' : plus ? '+' : ''}${M(m.amount)}</span></div>`;
  }

  function renderMoney() {
    const t = today(), list = state.money.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 40);
    app.innerHTML = `<div class="top"><div><h1>Money</h1><div class="sub">What each kid has earned, been paid and is owed</div></div></div>
      <div class="card">${state.kids.map(k => { const tt = E.totals(state, k.id, t); return `<div class="row tap" data-kid="${k.id}" data-open="kid">${av(k)}<div style="flex:1"><b>${esc(k.name)}</b><div class="muted" style="font-size:13px">Earned ${M(tt.earned)} · paid ${M(tt.paid)}</div></div>${tt.owed > 0 ? `<span class="owed">${M(tt.owed)} owed</span>` : '<span class="paidchip">✓ Paid up</span>'}</div>`; }).join('')}</div>
      <div class="sec">History</div><div class="card">${list.map(mrow).join('') || '<div class="empty">Nothing yet</div>'}</div>`;
  }

  function renderMore() {
    app.innerHTML = `<div class="top"><div><h1>More</h1></div></div>
      <div class="card"><div class="row tap" data-act="settings">⚙️ <b style="flex:1">Settings, looks and backup</b></div><div class="row tap" data-act="print">🖨️ <b style="flex:1">Print this week's chart</b></div><div class="row tap" data-act="calendar">📅 <b style="flex:1">Add payday to my calendar</b></div></div>
      <div class="sec">Start over</div><div class="card"><div class="row tap" data-act="startover">🧹 <b style="flex:1">${state.settings.demo ? 'Remove the example family' : 'Erase everything or see the example'}</b></div></div>`;
  }

  // ---------- kid mode: the phone handed to a kid ----------
  function kidMode(kidId) {
    const k = K(kidId), t = today();
    const draw = () => {
      const due = E.dueToday(state, k.id, t).sort(byTime);
      el.innerHTML = `<div class="khi">${av(k, 'xl')}<div class="hint">Hi ${esc(k.name)}! Tap what you've done today.${state.settings.pin ? ' <span class="lockchip">🔒 Locked</span>' : ''}</div></div><h1>Today's jobs</h1>
        <div class="list">${due.map(x => { const c = C(x.chore), st = x.status || ''; return `<button class="kbig ${st ? 'done' : ''}" data-ktick="${c.id}"><span class="ic">${c.icon || '⭐'}</span><span class="nm">${esc(c.name)}${st === 'wait' ? '<br><small style="font-size:14px;font-weight:600">Waiting for a grown-up to OK it</small>' : c.dueTime && !st ? `<br><small style="font-size:14px;font-weight:600">${dueTxt(c, st, t).startsWith('late') ? '⏰ Late! It was due by ' + fmtTime(c.dueTime) : 'Do it by ' + fmtTime(c.dueTime)}</small>` : ''}</span><span class="tick ${st}">${st === 'wait' ? CLOCK : CHECK}</span></button>`; }).join('') || '<div class="kbig">All done for today! 🎉</div>'}
        ${(state.extras || []).filter(x => (x.status === 'open' && (!x.kid || x.kid === k.id)) || (x.status === 'wait' && x.kid === k.id)).map(x => `<button class="kbig" data-kx="${x.id}"><span class="ic">⭐</span><span class="nm">${esc(x.name)}<br><small style="font-size:14px;font-weight:600">${x.status === 'wait' ? 'Waiting for a grown-up to OK it' : `Bonus: +${M(x.pay)}${x.dueDate ? ' · ' + jobDue(x) : ''}`}</small></span><span class="tick ${x.status === 'wait' ? 'wait' : ''}">${x.status === 'wait' ? CLOCK : CHECK}</span></button>`).join('')}</div>
        <button class="give" data-kdone>Done, give it back</button>`;
    };
    const el = document.createElement('aside'); el.className = 'kidmode'; el.setAttribute('aria-label', `${k.name}'s jobs`); el.style.setProperty('--kc', kidColor(k)); el.style.setProperty('--kci', inkOn(k));
    document.body.appendChild(el); draw();
    el.onclick = async e => {
      const bx = e.target.closest('[data-kx]');
      if (bx) { const x = state.extras.find(j => j.id === bx.dataset.kx); if (x && x.status === 'open') { state = { ...state, extras: state.extras.map(j => j.id === x.id ? { ...j, kid: k.id, status: state.settings.needOk ? 'wait' : 'ok', by: 'kid', done: t } : j) }; await S.save(state); draw(); } return; }
      const b = e.target.closest('[data-ktick]');
      if (b) { state = setTick(b.dataset.ktick, k.id, t, 'kid'); await S.save(state); draw(); const ch = document.createElement('div'); ch.className = 'cheer'; ch.textContent = ['🎉', '⭐', '👏', '🌟'][Math.floor(Math.random() * 4)]; document.body.appendChild(ch); requestAnimationFrame(() => ch.classList.add('on')); setTimeout(() => ch.remove(), 700); return; }
      if (e.target.closest('[data-kdone]')) {
        if (state.settings.pin) return pinPad(el);
        el.remove(); render();
      }
    };
  }

  function pinPad(kidEl) {   // the grown-up code to leave kid mode (Settings > Kid mode lock)
    const pad = document.createElement('div'); pad.className = 'pinpad'; let v = '';
    const draw = (msg) => { pad.innerHTML = `<div class="pinbox" role="dialog" aria-modal="true" aria-label="Grown-up code"><h2>🔒 Grown-up code</h2><p>${msg || 'Enter the 4 numbers to go back to the parent screens.'}</p>
      <div class="dots" aria-hidden="true">${[0, 1, 2, 3].map(i => `<span class="${i < v.length ? 'on' : ''}"></span>`).join('')}</div>
      <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}<button data-x="cancel">Cancel</button><button data-n="0">0</button><button data-x="del" aria-label="Delete">⌫</button></div></div>`; };
    draw(); document.body.appendChild(pad);
    pad.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.x === 'cancel') return pad.remove();
      if (b.dataset.x === 'del') { v = v.slice(0, -1); return draw(); }
      v += b.dataset.n; draw();
      if (v.length === 4) { if (v === state.settings.pin) { pad.remove(); kidEl.remove(); render(); } else { v = ''; setTimeout(() => draw('Not quite. Try again.'), 150); } }
    };
  }

  // ---------- sheets ----------
  function paySheet(kidId) {
    const k = K(kidId), owed = E.totals(state, k.id, today()).owed;
    openSheet(`<div class="sheethead"><h2>Pay ${esc(k.name)}</h2></div><div class="sbody"><div class="big-amt">${M(owed)}</div><p class="note" style="text-align:center">What ${esc(k.name)} has earned that you haven't paid yet.</p>
      <div class="field"><label for="pamt">Paying a different amount? (optional)</label><input id="pamt" inputmode="decimal" placeholder="${(owed / 100).toFixed(2)}"><p class="why">Pay less and you still owe the rest. Pay more and the extra comes off next time.</p></div></div>
      <div class="sticky"><button class="btn primary" id="pgo">Paid ${M(owed)}</button></div>`, sh => {
      const inp = sh.querySelector('#pamt'), go = sh.querySelector('#pgo');
      inp.oninput = () => { const v = parseMoney(inp.value); go.textContent = `Paid ${M(v == null ? owed : v)}`; };
      go.onclick = () => { const v = parseMoney(inp.value), amt = v == null ? owed : v; if (!(amt > 0)) return; closeSheet();
        commit({ ...state, money: [...state.money, { id: uid(), kid: k.id, type: 'paid', amount: amt, date: today(), note: 'Payday' }] }, `Paid ${k.name} ${M(amt)}`); };
    });
  }

  function reviewSheet(kidId) {
    const k = K(kidId), w = state.ticks.filter(t => t.kid === k.id && t.status === 'wait'), wx = (state.extras || []).filter(x => x.kid === k.id && x.status === 'wait');
    openSheet(`<div class="sheethead"><h2>${esc(k.name)} says these are done</h2><p class="note">OK the ones they really did. "Not done" doesn't count.</p></div><div class="sbody"><div class="card">${w.map(t => { const c = C(t.chore); return `<div class="crow"><span class="ic">${c.icon || '⭐'}</span><span class="nm">${esc(c.name)}<small>${dayLabel(t.date)}</small></span><button class="btn slim" data-no="${t.chore}|${t.date}">Not done</button><button class="btn primary slim" data-ok="${t.chore}|${t.date}">OK</button></div>`; }).join('')}${wx.map(x => `<div class="crow"><span class="ic">⭐</span><span class="nm">${esc(x.name)}<small>Bonus chore · +${M(x.pay)}</small></span><button class="btn slim" data-xno="${x.id}">Not done</button><button class="btn primary slim" data-xok="${x.id}">OK</button></div>`).join('')}</div></div>`, sh => {
      sh.onclick = e => {
        const bx = e.target.closest('[data-xok],[data-xno]');
        if (bx) { const id = bx.dataset.xok || bx.dataset.xno, ok = !!bx.dataset.xok;
          commit({ ...state, extras: state.extras.map(x => x.id === id ? (ok ? { ...x, status: 'ok' } : { ...x, status: 'open', kid: x.assigned || null, done: null }) : x) });
          if (!state.ticks.some(t => t.kid === k.id && t.status === 'wait') && !state.extras.some(x => x.kid === k.id && x.status === 'wait')) closeSheet(); else reviewSheet(kidId); return; }
        const b = e.target.closest('[data-ok],[data-no]'); if (!b) return;
        const [ch, d] = (b.dataset.ok || b.dataset.no).split('|'), st = b.dataset.ok ? 'ok' : 'no';
        commit({ ...state, ticks: state.ticks.map(t => t.kid === k.id && t.chore === ch && t.date === d ? { ...t, status: st } : t) });
        if (!state.ticks.some(t => t.kid === k.id && t.status === 'wait') && !state.extras.some(x => x.kid === k.id && x.status === 'wait')) closeSheet(); else reviewSheet(kidId);
      };
    });
  }

  function moneySheet(kind, kidId) {
    const k = K(kidId);
    const title = { bonus: 'Give a bonus', deduct: 'Take money away', spent: 'They spent some money' }[kind];
    openSheet(`<div class="sheethead"><h2>${title} · ${esc(k.name)}</h2></div><div class="sbody">
      ${kind === 'spent' ? `<div class="field"><label>Which jar did it come out of?</label><div class="opts"><button class="chip on" data-jar="spentSpend">Spend</button><button class="chip" data-jar="spentSave">Save</button><button class="chip" data-jar="gave">Share (gave it away)</button></div></div>` : ''}
      <div class="field"><label for="mamt">Amount</label><input id="mamt" inputmode="decimal" placeholder="${cur()}0.00"></div>
      <div class="field"><label for="mnote">What for (optional)</label><input id="mnote" placeholder="${kind === 'bonus' ? 'Great week' : kind === 'deduct' ? 'Left bike out' : 'Comic book'}"></div></div>
      <div class="sticky"><button class="btn primary" id="mgo">Save</button></div>`, sh => {
      let type = kind === 'spent' ? 'spentSpend' : kind;
      sh.querySelectorAll('[data-jar]').forEach(b => b.onclick = () => { type = b.dataset.jar; sh.querySelectorAll('[data-jar]').forEach(x => x.classList.toggle('on', x === b)); });
      sh.querySelector('#mgo').onclick = () => {
        const a = parseMoney(sh.querySelector('#mamt').value); if (!(a > 0)) return;
        if (type === 'deduct' && E.totals(state, k.id, today()).owed - a < 0 && !confirm(`This makes ${k.name} owe you ${M(a - E.totals(state, k.id, today()).owed)}. Go ahead?`)) return;
        closeSheet(); commit({ ...state, money: [...state.money, { id: uid(), kid: k.id, type, amount: a, date: today(), note: sh.querySelector('#mnote').value.trim() }] }, `${S.TYPE_NAME[type]}: ${M(a)}`);
      };
    });
  }

  function addSheet() {
    openSheet(`<h2>Add</h2><div class="card"><div class="row tap" data-a="chore">🧹 <b style="flex:1">A chore</b></div><div class="row tap" data-a="job">⭐ <b style="flex:1">A bonus chore<br><small class="muted">A one-off job that pays extra, like washing the car</small></b></div><div class="row tap" data-a="kid">🧒 <b style="flex:1">A kid</b></div></div>`, sh => {
      sh.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; closeSheet(); ({ chore: () => choreSheet(null), job: jobSheet, kid: () => kidSheet(null) })[b.dataset.a](); };
    });
  }

  function choreSheet(id) {
    const c = id ? C(id) : { id: uid(), name: '', icon: '🧹', who: 'each', kids: view.kid ? [view.kid] : [], days: [0, 1, 2, 3, 4, 5, 6], rates: [{ from: '0001-01-01', pay: 0 }], start: today() };
    let draft = JSON.parse(JSON.stringify(c)), mode = c.times ? 'times' : 'days';
    openSheet(`<div class="sheethead"><h2>${id ? 'Chore' : 'New chore'}</h2></div><div class="sbody">
      <div class="field"><label for="cn">Chore</label><input id="cn" value="${esc(c.name)}" placeholder="Make bed"></div>
      <div class="field"><label>Icon</label><div class="opts" id="ci">${ICONS.map(i => `<button class="chip ${i === c.icon ? 'on' : ''}" data-icon="${i}">${i}</button>`).join('')}</div></div>
      <div class="field"><label>Who</label><div class="opts" id="ck">${state.kids.map(k => `<button class="chip ${c.kids.includes(k.id) ? 'on' : ''}" data-k="${k.id}">${esc(k.name)}</button>`).join('')}</div>
        <div class="seg" id="cw"><button class="${c.who !== 'rotate' ? 'on' : ''}" data-w="each">Each kid does it</button><button class="${c.who === 'rotate' ? 'on' : ''}" data-w="rotate">They take turns each week</button></div></div>
      <div class="field"><label>When</label><div class="seg" id="cm"><button class="${mode === 'days' ? 'on' : ''}" data-m="days">On these days</button><button class="${mode === 'times' ? 'on' : ''}" data-m="times">A few times a week</button></div>
        <div id="cdays" class="daypick" ${mode === 'times' ? 'hidden' : ''}>${DAYS.map((d, i) => `<button class="${(c.days || []).includes(i) ? 'on' : ''}" data-day="${i}">${d.slice(0, 2)}</button>`).join('')}</div>
        <div id="ctimes" ${mode === 'days' ? 'hidden' : ''}><input id="ct" aria-label="Times a week" inputmode="numeric" value="${c.times || 2}" style="width:100px"> <span class="muted">times a week, any day</span></div></div>
      <div class="field"><label for="cdt">Due by a time? (optional)</label><div style="display:flex;gap:8px;align-items:center"><input id="cdt" type="time" value="${c.dueTime || ''}" style="width:150px"><button class="btn slim" id="cdtx" ${c.dueTime ? '' : 'hidden'}>No time</button></div><p class="why">Like "before school" or "by dinner". It shows on the chart, and turns red if it's late. Late chores still count.</p></div>
      <div class="field" id="cpf"><label for="cp">Money each time it's done</label><input id="cp" inputmode="decimal" value="${E.rateOn(c, today()) ? (E.rateOn(c, today()) / 100).toFixed(2) : ''}" placeholder="${cur()}0.00"><p class="why" id="cpw"></p></div>
      <p class="note" id="cpn" hidden></p>
      ${id ? '<button class="btn danger" id="cdel">Stop this chore (keeps the money already earned)</button>' : ''}</div>
      <div class="sticky"><button class="btn primary" id="cgo">Save</button></div>`, sh => {
      sh.querySelectorAll('[data-icon]').forEach(b => b.onclick = () => { draft.icon = b.dataset.icon; sh.querySelectorAll('[data-icon]').forEach(x => x.classList.toggle('on', x === b)); });
      const payShow = () => {   // only kids paid per chore earn money from a chore; allowance-only kids just track it
        const sel = draft.kids.map(K).filter(Boolean), paid = sel.filter(x => x.plan !== 'base'), allow = sel.filter(x => x.plan === 'base');
        sh.querySelector('#cpf').hidden = sel.length > 0 && !paid.length;
        sh.querySelector('#cpw').textContent = allow.length && paid.length ? `Only ${paid.map(x => x.name).join(' & ')} earn this. For ${allow.map(x => x.name).join(' & ')} it counts toward their allowance.` : 'Leave blank if it\'s just a job with no money.';
        const n = sh.querySelector('#cpn'); n.hidden = !(sel.length && !paid.length); n.textContent = `${allow.map(x => x.name).join(' & ')} ${allow.length > 1 ? 'get' : 'gets'} a set allowance, so this chore has no price. It counts toward the allowance.`;
      };
      sh.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { b.classList.toggle('on'); draft.kids = [...sh.querySelectorAll('[data-k].on')].map(x => x.dataset.k); payShow(); });
      payShow();
      sh.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { draft.who = b.dataset.w; sh.querySelectorAll('[data-w]').forEach(x => x.classList.toggle('on', x === b)); });
      sh.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; sh.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x === b)); sh.querySelector('#cdays').hidden = mode !== 'days'; sh.querySelector('#ctimes').hidden = mode !== 'times'; });
      sh.querySelectorAll('[data-day]').forEach(b => b.onclick = () => b.classList.toggle('on'));
      const cdt = sh.querySelector('#cdt'), cdtx = sh.querySelector('#cdtx');
      cdt.oninput = () => { cdtx.hidden = !cdt.value; }; cdtx.onclick = () => { cdt.value = ''; cdtx.hidden = true; };
      if (id) sh.querySelector('#cdel').onclick = () => { closeSheet(); commit({ ...state, chores: state.chores.map(x => x.id === id ? { ...x, end: E.addDays(today(), -1) } : x) }, `Stopped "${c.name}"`); };
      sh.querySelector('#cgo').onclick = () => {
        draft.name = sh.querySelector('#cn').value.trim(); if (!draft.name || !draft.kids.length) return;
        if (mode === 'times') { draft.times = Math.max(1, Math.min(7, parseInt(sh.querySelector('#ct').value, 10) || 1)); delete draft.days; }
        else { draft.days = [...sh.querySelectorAll('[data-day].on')].map(x => +x.dataset.day); delete draft.times; if (!draft.days.length) return; }
        if (/^\d\d:\d\d$/.test(cdt.value)) draft.dueTime = cdt.value; else delete draft.dueTime;
        const p = parseMoney(sh.querySelector('#cp').value) || 0;
        if (p !== E.rateOn(c, today())) draft.rates = [...(draft.rates || []).filter(r => r.from < today()), { from: today(), pay: p }];
        closeSheet();
        commit({ ...state, chores: id ? state.chores.map(x => x.id === id ? draft : x) : [...state.chores, draft] }, id ? 'Chore saved' : `Added "${draft.name}"`);
      };
    });
  }

  function jobSheet() {
    let who = null;
    openSheet(`<div class="sheethead"><h2>Bonus chore</h2><p class="note">A one-off job that pays extra this week, like washing the car. It's paid once, to whoever does it.</p></div><div class="sbody">
      <div class="field"><label for="jn">The job</label><input id="jn" placeholder="Wash the car"></div><div class="field"><label for="jp">Bonus</label><input id="jp" inputmode="decimal" placeholder="${cur()}5.00"></div>
      <div class="field"><label for="jd">Due by (optional)</label><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="jd" type="date" min="${today()}" aria-label="Due date" style="width:170px"><input id="jt" type="time" aria-label="Due time" style="width:140px"></div><p class="why">Like "before Grandma visits Saturday at 3". It shows on the chart and turns red if it's late.</p></div>
      <div class="field"><label>Who can do it?</label><div class="opts" id="jw"><button class="chip on" data-jw="">Whoever does it first</button>${state.kids.map(k => `<button class="chip" data-jw="${k.id}">${esc(k.name)}</button>`).join('')}</div></div></div>
      <div class="sticky"><button class="btn primary" id="jgo">Add bonus chore</button></div>`, sh => {
      sh.querySelectorAll('[data-jw]').forEach(b => b.onclick = () => { who = b.dataset.jw || null; sh.querySelectorAll('[data-jw]').forEach(x => x.classList.toggle('on', x === b)); });
      sh.querySelector('#jgo').onclick = () => { const n = sh.querySelector('#jn').value.trim(), p = parseMoney(sh.querySelector('#jp').value); if (!n || !(p > 0)) return; closeSheet();
        const jd = sh.querySelector('#jd').value, jt = sh.querySelector('#jt').value, due = /^\d{4}-\d\d-\d\d$/.test(jd) ? { dueDate: jd, ...(/^\d\d:\d\d$/.test(jt) ? { dueTime: jt } : {}) } : (/^\d\d:\d\d$/.test(jt) ? { dueDate: today(), dueTime: jt } : {});
        commit({ ...state, extras: [...state.extras, { id: uid(), name: n, pay: p, kid: who, assigned: who, status: 'open', added: today(), ...due }] }, `Added bonus chore "${n}"`); };
    });
  }

  function claimSheet(jobId) {
    const x = state.extras.find(j => j.id === jobId);
    if (x.kid) return commit({ ...state, extras: state.extras.map(j => j.id === jobId ? { ...j, status: 'ok', done: today(), by: 'parent' } : j) }, `${K(x.kid).name} did "${x.name}": +${M(x.pay)}`);
    openSheet(`<h2>${esc(x.name)} · +${M(x.pay)}</h2><p class="note">Who did it? The bonus goes to them.</p><div class="card">${state.kids.map(k => `<div class="row tap" data-c="${k.id}">${av(k)}<b style="flex:1">${esc(k.name)}</b></div>`).join('')}</div>`, sh => {
      sh.onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; closeSheet();
        commit({ ...state, extras: state.extras.map(j => j.id === jobId ? { ...j, kid: b.dataset.c, status: 'ok', done: today(), by: 'parent' } : j) }, `${K(b.dataset.c).name} did "${x.name}": +${M(x.pay)}`); };
    });
  }

  function kidSheet(id) {
    const k = id ? K(id) : { id: uid(), name: '', color: state.kids.length % 8, plan: 'both', base: 0, needs: 80, save: 20, give: 10, goal: { name: '', amount: 0 }, from: today() };
    let plan = k.plan;
    const scale = { week: 1, '2weeks': 2, month: 52 / 12 }[E.payEvery(state)];
    openSheet(`<div class="sheethead"><h2>${id ? esc(k.name) : 'Add a kid'}</h2></div><div class="sbody">
      <div class="field"><label for="kn">Name</label><input id="kn" value="${esc(k.name)}"></div>
      <div class="field"><label>Photo (optional)</label><div class="kphoto"><span id="kpv">${av({ ...k, name: k.name || '?' }, 'lg')}</span><label class="btn slim photobtn">${k.photo ? 'Change photo' : 'Choose a photo'}<input type="file" accept="image/*" id="kpf" hidden></label><button class="btn slim" id="kpx" ${k.photo ? '' : 'hidden'}>Remove</button></div><p class="why">Kids love seeing their own face when they tick their chores. The photo stays on this phone.</p></div>
      <div class="field"><label for="ka">Age (optional)</label><input id="ka" inputmode="numeric" value="${k.age || ''}" style="width:100px"><p class="why" id="ktyp"></p></div>
      <div class="field"><label>How do they earn money?</label><div class="opts" id="kp"><button class="chip" data-p="base">A set allowance</button><button class="chip" data-p="chores">Paid for each chore</button><button class="chip" data-p="both">Allowance + paid chores</button></div><p class="why" id="kpw"></p></div>
      <div class="field" id="kbase"><label for="kb">Allowance ${PER()}</label><input id="kb" inputmode="decimal" value="${k.base ? (k.base / 100).toFixed(2) : ''}" placeholder="${cur()}5.00"></div>
      <div class="field" id="kneeds"><label for="kd">Do they need to do their chores to get it?</label><div style="display:flex;align-items:center;gap:8px"><input id="kd" inputmode="numeric" value="${k.needs}" style="width:90px" aria-label="Percent of chores needed"><span class="muted">% of their chores (0 = they always get it)</span></div></div>
      <div class="sec">Money jars (optional)</div>
      <p class="note">Each time they earn, some can go into Save (for something bigger) and Share (to give away, like a gift for someone or a charity). The rest is theirs to Spend.</p>
      <div style="display:flex;gap:10px"><div class="field" style="flex:1"><label for="ks">Save %</label><input id="ks" inputmode="numeric" value="${k.save}"></div><div class="field" style="flex:1"><label for="kg">Share %</label><input id="kg" inputmode="numeric" value="${k.give}"></div></div>
      <div class="field"><label>Saving up for something? (optional)</label><div style="display:flex;gap:8px"><input id="kgn" value="${esc((k.goal || {}).name || '')}" placeholder="Lego set" aria-label="What they're saving for"><input id="kga" inputmode="decimal" value="${(k.goal || {}).amount ? (k.goal.amount / 100).toFixed(2) : ''}" placeholder="${cur()}40" style="width:110px" aria-label="How much it costs"></div></div></div>
      <div class="sticky"><button class="btn primary" id="kgo">Save</button></div>`, sh => {
      const show = () => {
        sh.querySelector('#kbase').hidden = plan === 'chores'; sh.querySelector('#kneeds').hidden = plan !== 'both';
        sh.querySelectorAll('[data-p]').forEach(x => x.classList.toggle('on', x.dataset.p === plan));
        sh.querySelector('#kpw').textContent = { base: `The same amount ${PER()}. Chores are still on their list, but they don't have prices.`, chores: 'Each chore has its own price. No set allowance.', both: 'A set allowance, plus extra money for chores that have a price.' }[plan];
      };
      const typ = () => { const a = parseInt(sh.querySelector('#ka').value, 10), v = E.typicalAllowance(a); sh.querySelector('#ktyp').textContent = v ? `For age ${a}, kids get about ${M(Math.round(v * scale / 25) * 25)} ${PER()} (US survey, 2025). Pick what works for your family.` : ''; };
      sh.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { plan = b.dataset.p; show(); });
      sh.querySelector('#ka').oninput = typ; show(); typ();
      let photo = k.photo || null;
      const pv = () => { sh.querySelector('#kpv').innerHTML = av({ ...k, name: sh.querySelector('#kn').value || k.name || '?', photo }, 'lg'); sh.querySelector('#kpx').hidden = !photo; };
      sh.querySelector('#kpf').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { photo = await readPhoto(f); pv(); } catch (err) { toast('That photo could not be read'); } };
      sh.querySelector('#kpx').onclick = () => { photo = null; pv(); };
      sh.querySelector('#kgo').onclick = () => {
        const name = sh.querySelector('#kn').value.trim(); if (!name) { toast('Add a name'); return; }
        const sv = Math.max(0, +sh.querySelector('#ks').value || 0), gv = Math.max(0, +sh.querySelector('#kg').value || 0);
        if (sv + gv > 100) { toast('Save + Share can add up to 100% at most'); return; }
        const next = { ...k, name, age: parseInt(sh.querySelector('#ka').value, 10) || null, plan, base: plan === 'chores' ? 0 : (parseMoney(sh.querySelector('#kb').value) || 0),
          needs: plan === 'both' ? Math.max(0, Math.min(100, +sh.querySelector('#kd').value || 0)) : 0, save: sv, give: gv, photo: photo || undefined, goal: { name: sh.querySelector('#kgn').value.trim(), amount: parseMoney(sh.querySelector('#kga').value) || 0 } };
        closeSheet(); commit({ ...state, kids: id ? state.kids.map(x => x.id === id ? next : x) : [...state.kids, next] }, id ? 'Saved' : `Added ${name}`);
      };
    });
  }

  const LOOKS = { sorbet: ['Sorbet Pop', 'Bright and playful, for younger kids'], ice: ['Ice & Wasabi', 'Clean and calm, teens approve'], throwback: ['Throwback', 'Soft retro, for mixed ages'], bento: ['Bento Box', 'Tiles in a grid, like a bento lunch'], wairo: ['Wa-iro 和色', 'Traditional Japanese colours'], kyoto: ['Kyoto Matcha 抹茶', 'Tea-house cream, framed in matcha green'], torii: ['Kyoto Torii 鳥居', 'Warm cream, framed in shrine vermilion'], aizome: ['Kyoto Ai-zome 藍染', 'Rice-paper cream, framed in indigo'] };
  function settingsSheet() {
    const st = state.settings, curSkin = document.documentElement.dataset.skin;
    openSheet(`<div class="sheethead"><h2>Settings</h2></div><div class="sbody">
      <div class="field"><label>Week starts</label><div class="seg" id="sws"><button data-ws="0" class="${st.weekStart === 0 ? 'on' : ''}">Sunday</button><button data-ws="1" class="${st.weekStart === 1 ? 'on' : ''}">Monday</button></div></div>
      <div class="field"><label>How often do you pay?</label><div class="seg"><button data-pe="week" class="${E.payEvery(state) === 'week' ? 'on' : ''}">Every week</button><button data-pe="2weeks" class="${E.payEvery(state) === '2weeks' ? 'on' : ''}">Every 2 weeks</button><button data-pe="month" class="${E.payEvery(state) === 'month' ? 'on' : ''}">Monthly</button></div></div>
      ${E.payEvery(state) === 'week' ? `<div class="field"><label>Payday</label><div class="daypick">${DAYS.map((d, i) => `<button class="${st.payday === i ? 'on' : ''}" data-pd="${i}">${d.slice(0, 2)}</button>`).join('')}</div></div>` : ''}
      ${E.payEvery(state) === '2weeks' ? `<div class="field"><label for="pst">Next payday</label><input id="pst" type="date" value="${E.periodOf(state, today()).end}"><p class="why">Then every 2 weeks after that.</p></div>` : ''}
      ${E.payEvery(state) === 'month' ? '<p class="why">Payday is the last day of each month.</p>' : ''}
      <div class="field"><label>When kids tick their own chores</label><div class="seg"><button data-ok="1" class="${st.needOk ? 'on' : ''}">I check them first</button><button data-ok="0" class="${!st.needOk ? 'on' : ''}">They count right away</button></div><p class="why">Checking first means a chore only counts once you've seen it's done.</p></div>
      <div class="field"><label for="spin">🔒 Kid mode lock (optional)</label><input id="spin" inputmode="numeric" maxlength="4" value="${esc(st.pin || '')}" placeholder="4 numbers" style="width:140px" autocomplete="off"><p class="why">When you tap "Hand to …" and give your child the phone, they only see their own chores. Set a 4-number code here and they'll need it to get back to your screens, so they can't pay themselves, OK their own chores or change settings. Pick numbers your kids don't know. Leave it empty for no lock.</p></div>
      <div class="field"><label>Look</label><div class="card">${LG.themes().map(k => `<div class="row tap ${k === curSkin ? 'on' : ''}" data-look="${k}"><b style="flex:1">${LOOKS[k][0]}<br><small class="muted">${LOOKS[k][1]}</small></b>${k === curSkin ? '✓' : ''}</div>`).join('')}</div></div>
      <div class="field"><label>Home layout</label><div class="seg"><button data-ui="b" class="${window.CC_UI === 'b' ? 'on' : ''}">A card per kid</button><button data-ui="a" class="${window.CC_UI === 'a' ? 'on' : ''}">One list</button><button data-ui="c" class="${window.CC_UI === 'c' ? 'on' : ''}">Side bar</button></div><p class="why">Same chores and money every way. Side bar keeps each kid one tap away on the left. Switch any time.</p></div>
      <div class="field"><label>Light or dark</label><div class="seg"><button data-th="auto" class="${(st.theme || 'auto') === 'auto' ? 'on' : ''}">Auto</button><button data-th="light" class="${st.theme === 'light' ? 'on' : ''}">Light</button><button data-th="dark" class="${st.theme === 'dark' ? 'on' : ''}">Dark</button></div></div>
      <div class="sec">Your data</div><p class="note">Everything stays on this phone. Save a backup now and then. Want the other parent to see it too? Send them a backup file to open on their phone. The two phones don't update each other.</p>
      <div style="display:flex;gap:8px"><button class="btn" data-x="backup">Save backup</button><button class="btn" data-x="restore">Restore</button></div>
      <button class="btn" data-x="csv">Money list for Excel / Google Sheets</button>
      <div class="sec">Start over</div><p class="note">${st.demo ? 'You’re looking at the example family. Remove it when you’re ready to add your own kids.' : 'Wipe this phone clean, or look at the example family to see everything the app can do.'}</p>
      <button class="btn danger" data-x="clear">${st.demo ? 'Remove the example family' : 'Erase everything…'}</button>${st.demo ? '<button class="btn" data-x="redemo">Reload a fresh example family</button>' : ''}<input type="file" id="file" accept=".json,application/json" hidden></div>
      <div class="sticky"><button class="btn primary" id="sdone">Done</button></div>`, sh => {
      sh.onclick = async e => {
        const b = e.target.closest('button[data-ws],button[data-pd],button[data-pe],button[data-ok],button[data-th],button[data-ui],[data-look],button[data-x]'); if (!b) return;
        if (b.dataset.pe) { state.settings.payEvery = b.dataset.pe; if (b.dataset.pe === '2weeks' && !state.settings.payStart) state.settings.payStart = E.weekStart(today(), state.settings.weekStart || 0); }
        if (b.dataset.ui) { window.CC_UI = b.dataset.ui; document.documentElement.setAttribute('data-ui', window.CC_UI); try { localStorage.setItem('cc-ui', window.CC_UI); } catch (err) {} }
        if (b.dataset.ws) state.settings.weekStart = +b.dataset.ws;
        if (b.dataset.pd) state.settings.payday = +b.dataset.pd;
        if (b.dataset.ok) state.settings.needOk = b.dataset.ok === '1';
        if (b.dataset.th) state.settings.theme = b.dataset.th;
        if (b.dataset.look) state.settings.skin = b.dataset.look;
        const x = b.dataset.x;
        if (x === 'backup') return S.download(S.backupBlob(state), `chore-chart-backup-${today()}.json`);
        if (x === 'csv') return S.download(new Blob([S.moneyCsv(state)], { type: 'text/csv' }), `chore-chart-money-${today()}.csv`);
        if (x === 'restore') return sh.querySelector('#file').click();
        if (x === 'clear') return startOver();
        if (x === 'redemo') { closeSheet(); state = demoState(); await S.save(state); view = { tab: 'home' }; render(); return toast('Fresh example family loaded'); }
        await S.save(state); closeSheet(); settingsSheet(); render();
      };
      const pst = sh.querySelector('#pst'); if (pst) pst.onchange = async () => { if (/^\d{4}-\d\d-\d\d$/.test(pst.value)) { state.settings.payStart = E.addDays(pst.value, -13); await S.save(state); render(); } };
      sh.querySelector('#spin').onchange = async e => { state.settings.pin = e.target.value.replace(/\D/g, '').slice(0, 4); await S.save(state); };
      sh.querySelector('#file').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const s = S.parseBackup(await f.text()); closeSheet(); await commit(upgrade(s), 'Backup restored'); } catch (err) { toast('That file is not a Chore Chart backup'); } };
      sh.querySelector('#sdone').onclick = () => { closeSheet(); render(); };
    });
  }

  function calendarFile() {   // a weekly repeating payday reminder for the phone's own calendar (no server, no push)
    const t = today(), pd = state.settings.payday, n = (pd - E.dow(t) + 7) % 7, d = E.addDays(t, n).replace(/-/g, '');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LayerGryph//Chore Chart//EN', 'BEGIN:VEVENT', `UID:payday-${d}@chore-chart`, `DTSTAMP:${d}T090000`,
      `DTSTART;VALUE=DATE:${d}`, 'RRULE:FREQ=WEEKLY', 'SUMMARY:Payday: open Chore Chart', 'DESCRIPTION:Open the Chore Chart app to see what each kid is owed.', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    S.download(new Blob([ics], { type: 'text/calendar' }), 'payday.ics');
  }

  // ---------- events ----------
  app.addEventListener('click', async e => {
    const b = e.target.closest('button,[data-open],[data-chore],.row.tap'); if (!b) return;
    const d = b.dataset;
    if (d.tick) { const was = tickOf(d.tick, d.kid, d.d); return commit(setTick(d.tick, d.kid, d.d, d.by), was ? 'Unticked' : null); }
    if (d.pay) return paySheet(d.pay);
    if (d.okall) return commit({ ...state, ticks: state.ticks.map(t => t.kid === d.okall && t.status === 'wait' ? { ...t, status: 'ok' } : t), extras: (state.extras || []).map(x => x.kid === d.okall && x.status === 'wait' ? { ...x, status: 'ok' } : x) }, `OK'd ${K(d.okall).name}'s chores`);
    if (d.review) return reviewSheet(d.review);
    if (d.handto) return kidMode(d.handto);
    if (d.claim) return claimSheet(d.claim);
    if (d.xdone) { const x = state.extras.find(j => j.id === d.xdone); if (!x) return;
      if (x.status === 'wait') return reviewSheet(d.kid);
      return commit({ ...state, extras: state.extras.map(j => j.id === x.id ? { ...j, kid: d.kid, status: 'ok', done: today(), by: 'parent' } : j) }, `${K(d.kid).name} did "${x.name}": +${M(x.pay)}`); }
    if (d.act === 'addjob') return jobSheet();
    if (d.money) return moneySheet(d.money, d.kid);
    if (d.editkid) return kidSheet(d.editkid);
    if (d.chore) return choreSheet(d.chore);
    if (d.back !== undefined) { view = { tab: 'kids' }; return render(); }
    if (d.open === 'kid') { view = { tab: 'kid', kid: d.kid }; scrollTo(0, 0); return render(); }
    if (d.act === 'addkid') return kidSheet(null);
    if (d.act === 'settings') return settingsSheet();
    if (d.act === 'startover') return startOver();
    if (d.act === 'print') return window.print();
    if (d.act === 'calendar') return calendarFile();
    if (d.act === 'demo') { state = demoState(); await S.save(state); return render(); }
  });
  app.addEventListener('change', async e => {
    const inp = e.target.closest('[data-photo]'); if (!inp || !inp.files[0]) return;
    try { const url = await readPhoto(inp.files[0]); await commit({ ...state, kids: state.kids.map(k => k.id === inp.dataset.photo ? { ...k, photo: url } : k) }, 'Photo added'); }
    catch (err) { toast('That photo could not be read'); }
  });
  document.querySelectorAll('#tabs .tab').forEach(b => { LG.pressable(b); b.onclick = () => { view = { tab: b.dataset.tab }; scrollTo(0, 0); render(); }; });
  $('#fab').onclick = addSheet;

  // ---------- start ----------
  (async function () {
    if (!LG.buildCheck(APP_BUILD)) return;
    try { state = await S.load(); } catch (e) { state = null; }
    state = upgrade(state || S.blank());
    if (location.hash === '#demo' || qp.get('demo') === '1') { state = demoState(); await S.save(state); }
    else if (state.settings.demo && state.settings.demoBuild !== APP_BUILD) { state = demoState(); await S.save(state); }   // an older example family: refresh it so new features show
    const t = qp.get('tab'); if (t) view = { tab: t, kid: qp.get('kid') };
    render();
    const sh = qp.get('sheet');
    if (sh === 'pay') paySheet(qp.get('kid') || state.kids[0].id);
    else if (sh === 'review') reviewSheet(qp.get('kid') || state.kids[0].id);
    else if (sh === 'chore') choreSheet(qp.get('chore'));
    else if (sh === 'add') addSheet();
    else if (sh === 'kid') kidSheet(qp.get('kid'));
    else if (sh === 'job') jobSheet();
    else if (sh === 'settings') settingsSheet();
    if (qp.get('mode') === 'kid' && qp.get('kid')) kidMode(qp.get('kid'));
    LG.registerSW();
  })();
})();
