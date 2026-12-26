/* Contrôle du simulateur : chances exactes comparées à 60 000 tirages, puis au moteur de recettes. node tests/test_emu.js */
const { load, idx, target, E } = require('./test_engine.js'); globalThis.PoeEngine = E; require('../emu.js'); const U = globalThis.PoeEmu; let bad = 0, nb = 0;
const N = +process.argv[2] || 60000, chk = (what, a, b, tol) => { nb++; if (Math.abs(a - b) > tol) { bad++; console.log('ÉCART', what, a.toFixed(4), b.toFixed(4)); } };
const T = [['Rings', [['p', /maximum Life/, 3], ['s', /to Fire Res/, 3], ['s', /to Cold Res/, 3]]], ['Boots_dex', [['p', /Movement Speed/, 3], ['p', /maximum Life$/, 4], ['s', /to Fire Res/, 4]]], ['Bows', [['p', /^#% increased Physical Damage$/, 4], ['s', /Attack Speed/, 3], ['p', /^Adds # to # Physical/, 4]]], ['Ruby', [['p', /increased Attack Damage/, 1], ['s', /Critical Damage/, 1]]]];
for (const [id, l] of T) {
  const mods = load(id), cls = idx.classes.find(c => c.id === id), gs = E.groupMods(mods), c = U.make(mods, cls, 82), want = l.map(x => { const t = target(gs, ...x); return { k: t.k, s: t.s, f: t.f, g: t.g, l: t.minLevel, low: t.low ?? E.nums(t.t)[0] }; });
  const items = [{ r: 0, a: [] }]; const mk = (...n) => { let it = { r: 0, a: [] }; for (const x of n) { const r = U.apply(c, it, { n: x }); if (!r.no) it = r.options ? U.take(r.item, r.options[0]) : r.item; } return it; };
  items.push(mk('Orb of Transmutation'), mk('Orb of Transmutation', 'Orb of Augmentation'), mk('Orb of Alchemy'), mk('Orb of Alchemy', 'Exalted Orb', 'Exalted Orb'), mk('Orb of Transmutation', 'Regal Orb'));
  for (const it of items) for (const o of U.orbs(c)) for (const om of [[], ...o.om.map(x => [x])]) {
    const act = { n: o.n, om, cat: om.some(x => /Catalysing/.test(x)) ? U.catalysts(c)[0] : null }, O = U.odds(c, it, act, want); if (O.no || O.fracture != null) continue;
    const n = o.type === 'essence' || o.type === 'pessence' ? 3000 : N / 10, had = U.have(c, it, want); let g = 0; const each = want.map(() => 0);
    for (let k = 0; k < n; k++) { const r = U.apply(c, it, act); let h = U.have(c, r.item, want); if (r.options) { const see = l => { for (const e of l) want.forEach((t, i) => { if (U.fits(U.M(c, e), t)) h[i] = true; }); }; see(r.options); if (r.again) see(r.again()); }
      const w = h.map((x, i) => x && !had[i]); if (w.some(Boolean)) g++; w.forEach((x, i) => x && each[i]++);
      for (const s of ['p', 's']) if (U.count(c, r.item, s) > U.cap(c, r.item)) { bad++; console.log('TROP', id, act); } if (new Set(r.item.a.map(e => U.M(c, e).f)).size !== r.item.a.length) { bad++; console.log('DOUBLE', id, act); } }
    const tol = p => 4.5 * Math.sqrt(Math.max(p * (1 - p), 3 / n) / n); chk(`${id} ${o.n} ${om}`, O.gain, g / n, tol(O.gain)); O.each.forEach((p, i) => p != null && chk(`${id} ${o.n} ${om} n°${i}`, p, each[i] / n, tol(p)));
    const tb = U.table(c, it, act); if (!tb.reveal) { const w = want[0], s = tb.list.filter(([m]) => U.fits(m, w)).reduce((a, x) => a + x[1], 0); if (O.each[0] != null) chk(`table ${id} ${o.n} ${om}`, s, O.each[0], tb.approx ? .015 : 1e-9); }
  }
  // une série d'une seule étape doit retrouver la chance affichée
  for (const n of ['Greater Orb of Transmutation', 'Orb of Alchemy']) { const w = [want[0]], p = U.odds(c, { r: 0, a: [] }, { n }, w).gain, r = U.tries(c, { r: 0, a: [] }, [{ n, adds: true, stop: true }], w, 20000); chk(`série ${id} ${n}`, r.win / r.n, p, 4.5 * Math.sqrt(p / 20000)); }
  // base blanche : mêmes chances que le moteur de recettes
  const Mo = E.solve({ mods, ilvl: 82, group: cls.group, cls: id, prices: idx.prices, baseCost: .02, targets: l.map(x => target(gs, ...x)) }).M;
  for (const a of Mo.actions({ ...Mo.START })) { const n = Object.keys(a.mats)[0], g = a.tr.reduce((s, [k, p]) => s + (k !== -1 && Mo.dec(k).m ? p : 0), 0); chk(`moteur ${id} ${n}`, U.odds(c, { r: 0, a: [] }, { n }, want).gain, g, a.type === 'alchemy' ? .01 : 1e-6); }
}
console.log(nb, 'contrôles,', bad, 'écarts'); process.exitCode = bad ? 1 : 0;
