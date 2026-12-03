/* The example family (shown on first open with "Explore the example family", and in screenshots).
 * Built relative to today so it always looks current: 5 weeks of history, every finished week paid on payday,
 * this week still owed, a few kid ticks waiting for an OK. No real names of anyone we know. */
(function (root) {
  'use strict';
  root.CC_DEMO = function (today, E) {
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const ws = E.weekStart(today, 0), start = E.addDays(ws, -35);
    const kids = [
      { id: 'sam', name: 'Sam', color: 0, age: 9, plan: 'both', base: 500, needs: 80, save: 20, give: 10, goal: { name: 'Lego set', amount: 4000 }, from: start },
      { id: 'ava', name: 'Ava', color: 2, age: 13, plan: 'chores', base: 0, needs: 0, save: 30, give: 5, goal: { name: 'Headphones', amount: 6000 }, from: start, look: 'ice' },
      { id: 'leo', name: 'Leo', color: 4, age: 6, plan: 'base', base: 300, needs: 0, save: 25, give: 10, goal: { name: 'Toy truck', amount: 1500 }, from: start },
    ];
    const r = (from, pay) => [{ from, pay }];
    const chores = [
      { id: 'bed', name: 'Make bed', icon: '🛏️', who: 'each', kids: ['sam', 'leo'], days: [0, 1, 2, 3, 4, 5, 6], rates: r('0001-01-01', 0), start, dueTime: '08:00' },
      { id: 'cat', name: 'Feed the cat', icon: '🐈', who: 'rotate', kids: ['sam', 'ava'], days: [0, 1, 2, 3, 4, 5, 6], rates: r('0001-01-01', 25), start },
      { id: 'dish', name: 'Empty dishwasher', icon: '🍽️', who: 'each', kids: ['ava'], days: [1, 2, 3, 4, 5], rates: r('0001-01-01', 50), start },
      { id: 'laundry', name: 'Fold laundry', icon: '👕', who: 'each', kids: ['ava'], times: 2, rates: r('0001-01-01', 100), start },
      { id: 'trash', name: 'Take out trash', icon: '🗑️', who: 'each', kids: ['ava'], days: [2, 5], rates: [{ from: '0001-01-01', pay: 50 }, { from: E.addDays(ws, -14), pay: 75 }], start, dueTime: '19:00' },
      { id: 'table', name: 'Set the table', icon: '🍴', who: 'each', kids: ['sam'], days: [1, 2, 3, 4, 5], rates: r('0001-01-01', 25), start, dueTime: '18:00' },
      { id: 'toys', name: 'Pick up toys', icon: '🧸', who: 'each', kids: ['leo'], days: [0, 1, 2, 3, 4, 5, 6], rates: r('0001-01-01', 0), start },
      { id: 'plants', name: 'Water the plants', icon: '🪴', who: 'each', kids: ['sam'], times: 1, rates: r('0001-01-01', 50), start },
    ];
    const ticks = [];
    for (let d = start; d <= today; d = E.addDays(d, 1)) {
      const w = E.weekStart(d, 0);
      for (const c of chores) for (const k of c.kids) {
        if (!E.choreForKid({ settings: { weekStart: 0 }, kids }, c, k, w)) continue;
        if (c.times) {
          const n = ticks.filter(t => t.chore === c.id && t.kid === k && t.date >= w).length;
          if (n < c.times && rnd() < 0.35) ticks.push({ chore: c.id, kid: k, date: d, by: 'parent', status: 'ok' });
          continue;
        }
        if (!c.days.includes(E.dow(d))) continue;
        // how each kid did, week by week, so the consistency chart has a story: Ava every week, Sam 3 in a row, Leo up and down
        const wi = Math.round(E.diffDays(start, w) / 7), P = { ava: [1, 1, 1, 1, 1, 0.95], sam: [0.95, 0.5, 1, 1, 1, 0.9], leo: [0.55, 1, 0.5, 0.5, 1, 0.8] };
        const p = (P[k] || [])[Math.min(wi, 5)] || 0.85;
        if (d === today && ((k === 'sam' && c.id === 'table') || (k === 'leo' && c.id === 'bed'))) { rnd(); continue; }   // left for the demo: one chore still to do, one late
        if (rnd() < p) ticks.push({ chore: c.id, kid: k, date: d, by: d === today && k !== 'ava' ? 'kid' : 'parent', status: d === today && k !== 'ava' ? 'wait' : 'ok' });
      }
    }
    const extras = [
      { id: 'car', name: 'Wash the car', pay: 500, kid: null, assigned: null, status: 'open', added: E.addDays(today, -2), dueDate: E.addDays(today, 2), dueTime: '16:00' },
      { id: 'garage', name: 'Sweep the garage', pay: 300, kid: 'ava', assigned: 'ava', status: 'open', added: E.addDays(today, -1), dueDate: today, dueTime: '17:00' },
      { id: 'bikes', name: 'Clean the bikes', pay: 200, kid: 'sam', assigned: null, status: 'wait', added: E.addDays(today, -1), done: today, by: 'kid' },
      { id: 'leaves', name: 'Rake the leaves', pay: 300, kid: 'sam', status: 'ok', done: E.addDays(ws, -6) },
    ];
    const money = [];
    const state = { version: 1, settings: { weekStart: 0, payday: 6, needOk: true, pin: '', currency: '$', demo: true }, kids, chores, ticks, extras, money };
    // every finished week was paid in full on its payday (Saturday = the week's last day)
    for (let w = start; E.addDays(w, 6) < today; w = E.addDays(w, 7)) {
      const pd = E.addDays(w, 6);
      for (const k of kids) {
        const owed = E.totals(state, k.id, pd).owed;
        if (owed > 0) money.push({ id: 'p' + k.id + w, kid: k.id, type: 'paid', amount: owed, date: pd, note: 'Payday' });
      }
    }
    money.push({ id: 'b1', kid: 'ava', type: 'bonus', amount: 200, date: E.addDays(ws, -10), note: 'Helped with the party' });
    money.push({ id: 's1', kid: 'sam', type: 'spentSpend', amount: 350, date: E.addDays(ws, -8), note: 'Comic book' });
    money.push({ id: 'g1', kid: 'leo', type: 'gave', amount: 100, date: E.addDays(ws, -4), note: 'Animal shelter jar' });
    money.push({ id: 'd1', kid: 'sam', type: 'deduct', amount: 100, date: E.addDays(ws, -3), note: 'Left bike out in the rain' });
    return state;
  };
})(window);
