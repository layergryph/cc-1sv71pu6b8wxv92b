/* LayerGryph Chore Chart: the money engine. Pure functions, no DOM, no storage.
 * Money rules are ported from the Kids' Chores & Allowance sheet (passed 30,264 Excel checks):
 *   chore pay  = OK'd ticks on dates inside the chore's active range, up to today, x the pay rate on that date
 *   done / due = ticks on due days / due days (the week's due count includes days still to come)
 *   base       = counts once the week's last day has arrived (and on/after the kid's base start),
 *                if due = 0 or done >= due x "base needs"
 *   earned     = chore pay + base + bonus - deductions        owed = earned - paid out
 *   jars       = earned x Save% / Give% (Spend gets the rest) - what was spent or given from that jar
 * App-only rules (SPEC section 3, independent model in tests/model.js): kid ticks wait for an OK, extra jobs,
 * rotation, "N times a week" chores, pay-rate history.
 * All money is whole cents (integers). Dates are 'YYYY-MM-DD' strings (no times, so no daylight-saving issues). */
(function (root) {
  'use strict';
  const DAY = 86400000;
  const toMs = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
  const iso = ms => new Date(ms).toISOString().slice(0, 10);
  const addDays = (d, n) => iso(toMs(d) + n * DAY);
  const dow = d => new Date(toMs(d)).getUTCDay();                       // 0 = Sunday
  const diffDays = (a, b) => Math.round((toMs(b) - toMs(a)) / DAY);    // b - a
  const weekStart = (d, ws) => addDays(d, -((dow(d) - (ws || 0) + 7) % 7));
  const min = (a, b) => (a < b ? a : b), max = (a, b) => (a > b ? a : b);
  const FAR_PAST = '0001-01-01', FAR_FUTURE = '9999-12-31';
  const TYPES = ['paid', 'bonus', 'deduct', 'spentSave', 'spentSpend', 'gave'];

  // half-up rounding of a non-negative cents value times a fraction (Excel-style, no float noise)
  function share(cents, frac) {
    const v = cents * frac;
    const r = Math.round(Math.abs(v) * 1e6) / 1e6;
    return Math.sign(v) * Math.floor(r + 0.5);
  }

  function kidById(state, id) { return state.kids.find(k => k.id === id); }

  /** the pay rate (cents) of a chore on a date: the last rate whose "from" is on or before the date */
  function rateOn(chore, d) {
    let r = 0, best = null;
    for (const x of chore.rates || []) if (x.from <= d && (best === null || x.from >= best)) { best = x.from; r = x.pay; }
    return r;
  }

  function activeOn(chore, d) { return (chore.start || FAR_PAST) <= d && d <= (chore.end || FAR_FUTURE); }

  /** which kid a chore belongs to in the week starting ws (null = everyone listed does their own) */
  function rotationKid(state, chore, ws) {
    if (chore.who !== 'rotate') return null;
    const kids = (chore.kids || []).filter(id => kidById(state, id));
    if (!kids.length) return undefined;
    const w0 = weekStart(chore.start || ws, state.settings.weekStart || 0);
    const n = Math.floor(diffDays(w0, ws) / 7);
    return kids[((n % kids.length) + kids.length) % kids.length];
  }

  /** does this chore count for this kid in the week starting ws? */
  function choreForKid(state, chore, kidId, ws) {
    if (!(chore.kids || []).includes(kidId)) return false;
    if (chore.who === 'rotate') return rotationKid(state, chore, ws) === kidId;
    return true;
  }

  function kidFrom(kid) { return kid.from || FAR_PAST; }

  /** a whole week for one kid: due, done, pay, base, bonus, jobs, waiting */
  function week(state, kidId, ws, today) {
    const kid = kidById(state, kidId);
    const out = { ws, we: addDays(ws, 6), due: 0, done: 0, chores: 0, jobs: 0, bonus: 0, base: 0, baseStatus: 'none', waiting: 0, total: 0, lines: [] };
    if (!kid) return out;
    const we = out.we, from = kidFrom(kid);
    const ticks = state.ticks.filter(t => t.kid === kidId && t.date >= ws && t.date <= we);
    for (const c of state.chores) {
      if (!(c.kids || []).includes(kidId)) continue;
      const mine = choreForKid(state, c, kidId, ws);
      const ct = ticks.filter(t => t.chore === c.id);
      let due = 0, done = 0, pay = 0, n = 0;
      if (c.times) {                                               // "N times this week", any days
        const activeDays = [...Array(7)].map((_, j) => addDays(ws, j)).filter(d => activeOn(c, d) && d >= from);
        if (mine && activeDays.length) due = c.times;
        for (const t of ct) if (t.status === 'ok' && activeOn(c, t.date) && t.date >= from && t.date <= today) { n++; pay += rateOn(c, t.date); }
        done = mine ? Math.min(n, due) : 0;
      } else {
        const days = c.days || [0, 1, 2, 3, 4, 5, 6];
        for (let j = 0; j < 7; j++) {
          const d = addDays(ws, j), isDue = mine && days.includes(dow(d)) && activeOn(c, d) && d >= from;
          if (isDue) due++;
          const t = ct.find(x => x.date === d && x.status === 'ok');
          if (t && activeOn(c, d) && d >= from && d <= today) { n++; pay += rateOn(c, d); if (isDue) done++; }
        }
      }
      if (kid.plan === 'base') pay = 0;                            // allowance-only kids: chores are tracked, never priced (owner 2026-12-02)
      out.due += due; out.done += done; out.chores += pay;
      if (due || n) out.lines.push({ chore: c.id, due, done, ticks: n, pay });
    }
    out.waiting = ticks.filter(t => t.status === 'wait').length;
    for (const x of state.extras || []) if (x.kid === kidId && x.status === 'ok' && x.done >= ws && x.done <= we && x.done <= today) out.jobs += x.pay;
    for (const m of state.money) if (m.kid === kidId && m.date >= ws && m.date <= we) {
      if (m.type === 'bonus') out.bonus += m.amount; else if (m.type === 'deduct') out.bonus -= m.amount;
    }
    // weekly allowance (when payday is every 2 weeks or monthly, the allowance is judged per pay period: period())
    const base = kid.plan === 'chores' || payEvery(state) !== 'week' ? 0 : (kid.base || 0);
    if (base > 0 && we >= (kid.baseFrom || FAR_PAST) && we >= from) {
      const needs = kid.plan === 'base' ? 0 : (kid.needs || 0) / 100;
      const enough = out.due === 0 || out.done >= out.due * needs - 1e-6;
      if (we <= today) { out.baseStatus = enough ? 'earned' : 'missed'; if (enough) out.base = base; }
      else out.baseStatus = enough ? 'on track' : 'pending';
    }
    out.total = out.chores + out.jobs + out.base + out.bonus;
    return out;
  }

  /* ---- pay periods (owner 2026-12-02: weekly, every 2 weeks, monthly) ----
   * week   = the calendar week (week start setting), payday = the chosen weekday (the sheet's rule)
   * 2weeks = 14 days from settings.payStart (the first day of any pay period), payday = its last day
   * month  = calendar month, payday = the last day of the month
   * The allowance is earned once per period if done / due over the whole period >= the kid's needs %.
   * Days-chores count each due day inside the period; an "N times a week" chore counts N for each week whose
   * first day falls inside the period (done = up to N ticks in that week). */
  function payEvery(state) { const p = state.settings.payEvery; return p === '2weeks' || p === 'month' ? p : 'week'; }
  function periodOf(state, d) {
    const p = payEvery(state);
    if (p === 'month') { const s = d.slice(0, 8) + '01', n = addDays(addDays(s, 32).slice(0, 8) + '01', -1); return { start: s, end: n }; }
    if (p === '2weeks') {
      const a = state.settings.payStart || weekStart('2026-01-04', state.settings.weekStart || 0);
      const k = Math.floor(diffDays(a, d) / 14), s = addDays(a, 14 * k); return { start: s, end: addDays(s, 13) };
    }
    const s = weekStart(d, state.settings.weekStart || 0); return { start: s, end: addDays(s, 6) };
  }
  function period(state, kidId, start, end, today) {
    const kid = kidById(state, kidId), ws0 = state.settings.weekStart || 0;
    const out = { start, end, due: 0, done: 0, base: 0, baseStatus: 'none' };
    if (!kid) return out;
    const from = kidFrom(kid);
    for (const c of state.chores) {
      if (!(c.kids || []).includes(kidId)) continue;
      if (c.times) {
        for (let ws = weekStart(start, ws0); ws <= end; ws = addDays(ws, 7)) {
          if (ws < start || !choreForKid(state, c, kidId, ws)) continue;
          const days = [...Array(7)].map((_, j) => addDays(ws, j));
          if (!days.some(d => activeOn(c, d) && d >= from)) continue;
          const n = state.ticks.filter(t => t.chore === c.id && t.kid === kidId && t.status === 'ok' && t.date >= ws && t.date <= addDays(ws, 6) && activeOn(c, t.date) && t.date >= from && t.date <= today).length;
          out.due += c.times; out.done += Math.min(n, c.times);
        }
      } else {
        const days = c.days || [0, 1, 2, 3, 4, 5, 6];
        for (let d = start; d <= end; d = addDays(d, 1)) {
          if (!choreForKid(state, c, kidId, weekStart(d, ws0)) || !days.includes(dow(d)) || !activeOn(c, d) || d < from) continue;
          out.due++;
          if (d <= today && state.ticks.some(t => t.chore === c.id && t.kid === kidId && t.date === d && t.status === 'ok')) out.done++;
        }
      }
    }
    const base = kid.plan === 'chores' ? 0 : (kid.base || 0);
    if (base > 0 && end >= (kid.baseFrom || FAR_PAST) && end >= from) {
      const needs = kid.plan === 'base' ? 0 : (kid.needs || 0) / 100;
      const enough = out.due === 0 || out.done >= out.due * needs - 1e-6;
      if (end <= today) { out.baseStatus = enough ? 'earned' : 'missed'; if (enough) out.base = base; }
      else out.baseStatus = enough ? 'on track' : 'pending';
    }
    return out;
  }
  function periods(state, kidId, today) {
    const f = firstDate(state, kidId), out = [];
    if (!f || f > today) return out;
    for (let p = periodOf(state, f); p.start <= today; p = periodOf(state, addDays(p.end, 1))) out.push(period(state, kidId, p.start, p.end, today));
    return out;
  }

  /** the earliest date that matters for a kid (first week to count from) */
  function firstDate(state, kidId) {
    let f = null;
    const take = d => { if (d && d > FAR_PAST && (f === null || d < f)) f = d; };
    const kid = kidById(state, kidId);
    take(kid && kid.from);
    for (const c of state.chores) if ((c.kids || []).includes(kidId)) take(c.start);
    for (const t of state.ticks) if (t.kid === kidId) take(t.date);
    for (const x of state.extras || []) if (x.kid === kidId) take(x.done);
    return f;
  }

  /** every week from the kid's first date to the week containing today */
  function weeks(state, kidId, today) {
    const f = firstDate(state, kidId), ws0 = state.settings.weekStart || 0, out = [];
    if (!f || f > today) return out;
    for (let ws = weekStart(f, ws0), end = weekStart(today, ws0); ws <= end; ws = addDays(ws, 7)) out.push(week(state, kidId, ws, today));
    return out;
  }

  /** all-time totals for a kid up to today (money lines count whatever their date, like the sheet) */
  function totals(state, kidId, today) {
    const kid = kidById(state, kidId);
    const t = { chores: 0, jobs: 0, base: 0, bonus: 0, earned: 0, paid: 0, owed: 0, spentSave: 0, spentSpend: 0, gave: 0, save: 0, spend: 0, give: 0 };
    if (!kid) return t;
    for (const w of weeks(state, kidId, today)) { t.chores += w.chores; t.jobs += w.jobs; t.base += w.base; }
    if (payEvery(state) !== 'week') for (const p of periods(state, kidId, today)) t.base += p.base;
    for (const m of state.money) if (m.kid === kidId) {
      if (m.type === 'bonus') t.bonus += m.amount; else if (m.type === 'deduct') t.bonus -= m.amount;
      else if (m.type === 'paid') t.paid += m.amount; else if (m.type === 'spentSave') t.spentSave += m.amount;
      else if (m.type === 'spentSpend') t.spentSpend += m.amount; else if (m.type === 'gave') t.gave += m.amount;
    }
    t.earned = t.chores + t.jobs + t.base + t.bonus;
    t.owed = t.earned - t.paid;
    const sp = (kid.save || 0) / 100, gp = (kid.give || 0) / 100, ok = sp >= 0 && gp >= 0 && sp + gp <= 1;
    const saveIn = ok ? share(t.earned, sp) : 0, giveIn = ok ? share(t.earned, gp) : 0;
    t.save = saveIn - t.spentSave; t.give = giveIn - t.gave; t.spend = t.earned - saveIn - giveIn - t.spentSpend;
    return t;
  }

  /** consistency: the last n weeks' done-rate (newest last) and the current run of finished weeks at or above the
   * target %. The week in progress is shown but never breaks a run. Target = the kid's own; else 80. */
  function consistency(state, kidId, today, n) {
    const kid = kidById(state, kidId), target = kid && kid.consistency ? kid.consistency : (kid && kid.plan === 'both' && kid.needs ? kid.needs : 80);
    const all = weeks(state, kidId, today).map(w => ({ ws: w.ws, done: w.done, due: w.due, pct: w.due ? w.done / w.due : null, finished: w.we <= today }));
    let run = 0, best = 0, cur = 0;
    for (const w of all) {
      if (!w.finished || w.pct === null) continue;
      if (w.pct * 100 >= target - 1e-9) { cur++; best = Math.max(best, cur); } else cur = 0;
    }
    run = cur;
    return { target, weeks: all.slice(-(n || 8)), run, best };
  }

  /** is today (or the most recent payday) a payday that hasn't been paid? */
  function lastPayday(state, today) {
    if (payEvery(state) !== 'week') { const p = periodOf(state, today); return p.end === today ? today : addDays(p.start, -1); }
    const pd = state.settings.payday == null ? 6 : state.settings.payday;
    return addDays(today, -((dow(today) - pd + 7) % 7));
  }


  /** what Home shows, most urgent first */
  function home(state, today) {
    const items = [], pd = lastPayday(state, today);
    // payday card: on payday, every kid who is owed; on other days, only money still owed from the last payday
    const owing = state.kids.map(k => {
      const owed = totals(state, k.id, today).owed;
      const paidSince = state.money.filter(m => m.kid === k.id && m.type === 'paid' && m.date > pd && m.date <= today).reduce((a, m) => a + m.amount, 0);
      const fromPayday = totals(state, k.id, pd).owed - paidSince;
      return { kid: k.id, owed, show: pd === today ? owed > 0 : fromPayday > 0 && owed > 0 };
    }).filter(x => x.show).map(x => ({ kid: x.kid, owed: x.owed }));
    if (owing.length) items.push({ kind: 'payday', date: pd, kids: owing });
    const waiting = state.kids.map(k => ({ kid: k.id, n: state.ticks.filter(t => t.kid === k.id && t.status === 'wait').length })).filter(x => x.n);
    if (waiting.length) items.push({ kind: 'waiting', kids: waiting });
    items.push({ kind: 'today', kids: state.kids.map(k => ({ kid: k.id, chores: dueToday(state, k.id, today) })) });
    const open = (state.extras || []).filter(x => x.status === 'open');
    if (open.length) items.push({ kind: 'jobs', jobs: open.map(x => x.id) });
    const goals = state.kids.filter(k => k.goal && k.goal.amount > 0 && totals(state, k.id, today).save >= k.goal.amount);
    if (goals.length) items.push({ kind: 'goals', kids: goals.map(k => k.id) });
    return items;
  }

  /** chores a kid should do today: [{chore, done, status, times, doneThisWeek}] */
  function dueToday(state, kidId, today) {
    const ws = weekStart(today, state.settings.weekStart || 0), kid = kidById(state, kidId), out = [];
    if (!kid || today < kidFrom(kid)) return out;
    for (const c of state.chores) {
      if (!choreForKid(state, c, kidId, ws) || !activeOn(c, today)) continue;
      const t = state.ticks.find(x => x.chore === c.id && x.kid === kidId && x.date === today && x.status !== 'no');
      if (c.times) {
        const n = state.ticks.filter(x => x.chore === c.id && x.kid === kidId && x.date >= ws && x.date <= today && x.status !== 'no').length;
        if (n < c.times || t) out.push({ chore: c.id, status: t ? t.status : null, times: c.times, doneThisWeek: n });
      } else if ((c.days || [0, 1, 2, 3, 4, 5, 6]).includes(dow(today))) out.push({ chore: c.id, status: t ? t.status : null });
    }
    return out;
  }

  /** typical weekly allowance by age (cents), Greenlight 2025 medians (FOUNDATION section 4), for suggestions only */
  const TYPICAL = { 5: 618, 10: 853, 13: 1159, 17: 2147 };
  function typicalAllowance(age) {
    const ks = Object.keys(TYPICAL).map(Number).sort((a, b) => a - b);
    if (!age) return null;
    if (age <= ks[0]) return TYPICAL[ks[0]];
    if (age >= ks[ks.length - 1]) return TYPICAL[ks[ks.length - 1]];
    for (let i = 0; i < ks.length - 1; i++) if (age <= ks[i + 1]) {
      const a = ks[i], b = ks[i + 1], v = TYPICAL[a] + (TYPICAL[b] - TYPICAL[a]) * (age - a) / (b - a);
      return Math.round(v / 25) * 25;                                // nearest 25 cents
    }
    return null;
  }

  const E = { consistency, payEvery, periodOf, period, periods, addDays, dow, diffDays, weekStart, rateOn, activeOn, rotationKid, choreForKid, week, weeks, totals, home, dueToday, lastPayday, share, typicalAllowance, TYPES };
  if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.CCEngine = E;
})(this);
