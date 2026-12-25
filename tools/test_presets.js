const { load, idx, E } = require('./test_engine.js'); require('../demand.js'); const D = globalThis.PoeDemand;
const tags = new Set(); let odd = [];
for (const c of idx.classes) {
  const m = load(c.id), g = E.groupMods(m); m.forEach(x => (x.tags || []).forEach(t => tags.add(t)));
  const p = D.presets(c.label, c.group, g, 82, c.group === 'jewel' ? 2 : 3);
  console.log(c.id, p.map(x => `\n   [${x.name}] ` + x.p.map(g => g.g).join(' · ') + ' || ' + x.s.map(g => g.g).join(' · ')).join(''));
  c.bases.forEach(b => { if (/DNT|UNUSED|\[|test/i.test(b.n)) odd.push(b.n); });
}
console.log([...tags].join(' ')); console.log('odd', odd.length, odd.slice(0, 20));
