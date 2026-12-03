/* LayerGryph Chore Chart storage: the shared store (lib/lg-store.js).
 * NEVER change `db` after release: buyers' data lives under 'layergryph-chore-chart'. */
(function (root) {
  'use strict';
  const S = root.LGStore.create({
    db: 'layergryph-chore-chart',
    app: 'LayerGryph Chore Chart',
    blank: () => ({ version: 1, settings: { weekStart: 0, payday: 6, needOk: true, pin: '', currency: '$' }, kids: [], chores: [], ticks: [], extras: [], money: [] }),
    validate: s => Array.isArray(s.kids) && Array.isArray(s.chores) && Array.isArray(s.ticks) && Array.isArray(s.money),
  });
  const TYPE_NAME = { paid: 'Paid out', bonus: 'Bonus', deduct: 'Taken away', spentSave: 'Spent from Save', spentSpend: 'Spent from Spend', gave: 'Gave from Share' };
  S.moneyCsv = state => S.csv([['Date', 'Kid', 'Type', 'Amount', 'Note']].concat(state.money.slice().sort((a, b) => (a.date < b.date ? -1 : 1)).map(m => {
    const k = state.kids.find(x => x.id === m.kid);
    return [m.date, k ? k.name : '', TYPE_NAME[m.type] || m.type, (m.amount / 100).toFixed(2), m.note || ''];
  })));
  S.TYPE_NAME = TYPE_NAME;
  root.CCStore = S;
})(window);
