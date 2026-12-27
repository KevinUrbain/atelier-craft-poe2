/* Conseils de la version 4 sur des objets tirés au hasard : les chances annoncées doivent être celles du simulateur,
   et un palier plus haut doit coûter plus cher. node tests/test_advice.js [part] [parts] [par classe] */
const { load, idx, E } = require('./test_engine.js'); globalThis.PoeEngine = E; for (const f of ['emu', 'demand', 'magic', 'advice', 'worker']) require(`../${f}.js`);
const U = PoeEmu, D = PoeDemand, A = PoeAdvice, [part = 0, parts = 1, per = 2] = process.argv.slice(2).map(Number); let nb = 0, bad = 0, items = 0, slow = 0, warn = 0;
const chk = (ok, ...t) => { nb++; if (!ok) { bad++; console.log('ÉCART', ...t); } };
const SEQ = [[], ['Greater Orb of Transmutation'], ['Orb of Transmutation', 'Orb of Augmentation'], ['Orb of Transmutation', 'Regal Orb', 'Exalted Orb'], ['Orb of Alchemy'], ['Orb of Alchemy', 'Exalted Orb', 'Exalted Orb']];
idx.classes.forEach((cls, ci) => {
  if (ci % parts !== part) return; const mods = load(cls.id), gs = E.groupMods(mods), max = cls.group === 'jewel' ? 2 : 3;
  for (let q = 0; q < per; q++) {
    const ilvl = [82, 60, 75][(ci + q) % 3], c = U.make(mods, cls, ilvl), pr = D.presets(cls.label, cls.group, gs, ilvl, max); let it = { r: 0, a: [] }; for (const n of SEQ[(ci + q * 3) % SEQ.length]) { const r = U.apply(c, it, { n }); if (!r.no) it = r.item; } items++;
    const L = it.a.map(e => { const m = U.M(c, e), g = gs.find(g => g.tiers.includes(m)); return { g, tier: g.tiers.indexOf(m), s: m.s }; }), prof = pr[A.style(L, pr)], rates = L.map(x => A.rate(x, prof, ilvl)), kept = L.filter((x, i) => A.KEEP[rates[i]]), n = s => kept.filter(k => k.s === s).length, ideal = {};
    for (const s of ['p', 's']) ideal[s] = A.ideals(s, kept, prof, gs, ilvl, [], max - n(s)); let prev = 0; const where = `${cls.id} ${ilvl} [${it.a.map(e => U.M(c, e).t).join(' ; ')}]`;
    chk(new Set([...kept, ...ideal.p, ...ideal.s].map(x => x.g.s + x.g.f)).size === kept.length + ideal.p.length + ideal.s.length, 'famille en double', where);
    for (const l of A.levels(n('p'), n('s'), max).slice(0, 3)) { let best = Infinity;
      for (const [p, s] of l.l) { const G = A.goal(kept, ideal, p, s, ilvl); if (!G) continue; const t0 = Date.now(), r = PoeJob({ type: 'options', cfg: { mods, cls: cls.id, group: cls.group, ilvl, prices: idx.prices, priceKey: 1, baseCost: .02, disabled: A.OFF, goal: G.goal, targets: G.list.map(x => PoeMagic.target(x.g, x.tier)) }, state: A.state(it.r, L, G.list) }); slow = Math.max(slow, Date.now() - t0);
        if (!r.ok || !r.list?.length) { console.log('impossible', where, p, s); continue; } best = Math.min(best, r.x, r.blank); if (r.cheaper) warn++;
        const want = G.list.map(x => { const t = x.g.tiers[x.tier]; return { k: x.g.k, s: x.g.s, f: x.g.f, g: x.g.g, l: t.l, low: E.nums(t.t)[0] ?? 0 }; });
        for (const a of r.list) { const k = Object.keys(a.mats), cat = k.find(x => /Catalyst$/.test(x)), act = { n: k.find(x => !/^Omen/.test(x) && x !== cat), om: k.filter(x => /^Omen/.test(x)), cat }, O = U.odds(c, it, act, want); chk(!O.no, 'refusé par le simulateur', where, act.n, O.no); if (O.no || O.fracture != null) continue;
          chk(Math.abs(O.gain - a.gain) < .04 + .2 * O.gain,   /* le moteur fait une moyenne sur les familles déjà prises par les affixes inutiles ; la page affiche la valeur exacte */
             'gain', where, k.join('+'), a.gain.toFixed(4), O.gain.toFixed(4)); chk(O.loss > a.lost - .01 && O.loss < a.lost + .1, 'perte', where, k.join('+'), a.lost.toFixed(3), O.loss.toFixed(3)); } }
      if (best < Infinity) { chk(best >= prev * .98, 'palier moins cher que le précédent', where, l.n, prev, best); prev = best; } }
  }
});
console.log(`partie ${part} : ${items} objets, ${nb} contrôles, ${bad} écarts, ${warn} objets moins rentables qu’une base blanche, calcul le plus long ${slow} ms`); process.exitCode = bad ? 1 : 0;
