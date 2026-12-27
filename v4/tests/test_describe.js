/* Chaque currency proposée par l'app a une description. Avec un fichier { nom: [type, [textes du jeu]] }, compare aussi le texte du jeu.
   Usage : node tests/test_describe.js [fichier.json] */
const { load, idx, E } = require('./test_engine.js'); globalThis.PoeEngine = E; require('../emu.js'); require('../describe.js');
const U = PoeEmu, T = PoeDescribe, ref = process.argv[2] && JSON.parse(require('fs').readFileSync(process.argv[2])), seen = new Set(); let bad = 0, n = 0;
const flat = s => s.toLowerCase().replace(/[^a-z0-9]/g, ''), fail = (...a) => { bad++; console.log(...a); };
for (const c of idx.classes) {
  const mods = load(c.id);
  for (const l of [82, 60, 30]) {
    const x = U.make(mods, c, l), names = U.orbs(x).flatMap(o => [o.n, ...o.om]); if (c.group === 'jewel' || c.group === 'jewellery') names.push(...U.catalysts(x));
    for (const k of new Set(names)) {
      const d = T.of(k, { mods, cls: c }); n++; seen.add(k); if (!d || !d.does || !d.game || !/^Omen/.test(k) && (!d.lose || !d.need)) { fail('sans description :', c.id, k); continue; }
      const o = U.orb(x, k); if (o?.give && !o.give.every(m => d.does.includes(m.t))) fail('affixe absent :', c.id, k); if (o && /pessence|chaos|annul/.test(o.type) !== /^(Un affixe|L’affixe)/.test(d.lose)) fail('retrait :', k);
      if (T.html(k, { mods, cls: c }).includes('undefined')) fail('texte incomplet :', k);
    }
  }
}
for (const l of Object.values(E.FORGE)) for (const k of l) if (!T.of(k)) fail('sans description :', k);
if (ref) for (const k of seen) { const g = T.of(k).game, all = flat((ref[k]?.[1] || []).join(' ')); for (const p of g.split('. ')) if (!all.includes(flat(p))) fail('texte du jeu différent :', k, '|', p); }
console.log(`${seen.size} objets, ${n} contrôles, ${bad} écart${bad > 1 ? 's' : ''}`); process.exitCode = bad ? 1 : 0;
