/* Écrit v3/data/magic.json : meilleures bases Magic par type d'objet, avec le coût moyen pour les refaire.
   Usage : node v3/tools/build_magic.js (lancé chaque jour après la mise à jour des prix) */
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '../..');
for (const f of ['engine', 'demand', 'magic', 'worker']) require(`../${f}.js`);
const { PoeEngine: E, PoeMagic: M, PoeDemand: D, PoeJob } = globalThis, read = f => JSON.parse(fs.readFileSync(path.join(R, 'data', f)));
const idx = read('index.json'), P = read('prices.json'), ilvl = 82, baseCost = 6 / P.rates.exalted;
const list = idx.classes.map(c => {
  const mods = E.tuneWeights(read(c.id + '.json')), groups = E.groupMods(mods), prof = D.presets(c.label, c.group, groups, ilvl, c.group === 'jewel' ? 2 : 3), p = M.best(groups, ilvl, 'p', 4), s = M.best(groups, ilvl, 's', 4);
  const pr = M.pairs(p, s, prof, 3).map(([i, j]) => [p[i], s[j]]), tg = g => M.target(g, M.topTier(g, ilvl));
  const costs = PoeJob({ type: 'magic', cfg: { mods, cls: c.id, group: c.group, ilvl, prices: P.prices, baseCost, disabled: M.OFF, magic: true }, lists: pr.map(l => l.map(tg)) }).list;
  const plain = c.bases.filter(b => !/^Rune/.test(b.n)), top = Math.max(...plain.map(b => b.lv));
  return { id: c.id, base: plain.find(b => b.lv === top).n, pairs: pr.map((l, k) => ({ g: l.map(g => g.id), t: l.map(g => tg(g).t), e: l.some(g => g.tiers[M.topTier(g, ilvl)].e) ? 1 : 0, x: costs[k] && +costs[k].toPrecision(3) })) };
});
if (list.some(c => !c.pairs.length || c.pairs.some(p => !(p.x > 0)))) throw Error('combinaison sans coût');
fs.writeFileSync(path.join(__dirname, '../data/magic.json'), JSON.stringify({ date: P.date, ilvl, list }).replace(/\{"id"/g, '\n{"id"') + '\n');
console.log(list.length, 'types');
