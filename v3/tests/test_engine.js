const fs = require('fs'), path = require('path'); require('../engine.js'); const E = globalThis.PoeEngine;
const D = path.join(__dirname, '../../data'), idx = { ...JSON.parse(fs.readFileSync(D + '/index.json')), ...JSON.parse(fs.readFileSync(D + '/prices.json')) };
const load = c => E.tuneWeights(JSON.parse(fs.readFileSync(`${D}/${c}.json`)));
function target(gs, side, re, tier, kind) { const g = gs.find(g => g.s === side && re.test(g.g) && (!kind || g.k === kind)); if (!g) throw Error('no ' + re); const t = g.tiers[Math.min(tier - 1, g.tiers.length - 1)]; return { ...g, tiers: 0, minLevel: t.l, low: E.nums(t.t)[0], t: t.t }; }
function run(cls, group, list, extra = {}) {
  const mods = load(cls), gs = E.groupMods(mods), targets = list.map(l => target(gs, ...l)), t0 = Date.now();
  const S = E.solve({ mods, ilvl: 82, group, cls, prices: idx.prices, baseCost: 0.02, targets, ...extra }, extra.states);
  console.log(`\n### ${cls}`, targets.map(t => t.t).join(' | ')); if (!S.ok) { console.log('INFEASIBLE', S.N); return; }
  console.log(`cost ${S.x.toFixed(3)} div, perTry ${S.perTry.toExponential(2)}, states ${S.N}, ${Date.now() - t0} ms, rounds ${S.rounds} trunc ${S.truncated}`);
  for (const d of E.recipe(S, 0)) console.log('  -', d.restart ? 'RESTART' : `${Object.entries(d.mats).map(([k, v]) => (v > 1 ? v + 'x ' : '') + k).join(' + ')}  ok=${(d.pOk * 100).toFixed(2)}% gain=${(d.pGain * 100).toFixed(2)}%  fail→ ${d.fail.map(f => (f.p * 100).toFixed(0) + '% ' + (f.restart ? 'restart' : f.next.restart ? 'restart' : Object.keys(f.next.mats || {}).join('+'))).join(' ; ')}`);
  return S;
}
if (require.main === module) {
  run('Rings', 'jewellery', [['s', /to Fire Res/, 2]]);
  run('Rings', 'jewellery', [['p', /maximum Life/, 2], ['s', /to Fire Res/, 2], ['s', /to Cold Res/, 2]]);
  run('Boots_dex', 'armour', [['p', /Movement Speed/, 1], ['p', /maximum Life$/, 2], ['s', /to Fire Res/, 2], ['s', /to Chaos Res/, 2]]);
  run('Bows', 'weapon', [['p', /^#% increased Physical Damage$/, 2], ['p', /^Adds # to # Physical/, 2], ['p', /Physical Damage \/ #/, 2], ['s', /Attack Speed/, 2]]);
  run('Wands', 'weapon', [['p', /all Spell Skills/, 1], ['p', /^#% more Spell Damage$/, 2], ['s', /Cast Speed/, 2], ['s', /Critical Hit Chance/, 2]]);
  run('Bows', 'weapon', [['p', /^#% increased Physical Damage$/, 1], ['p', /^Adds # to # Physical/, 1], ['p', /Physical Damage \/ #/, 1], ['s', /Attack Speed/, 1], ['s', /Critical Damage/, 1], ['s', /Critical Hit/, 1]]);
}
module.exports = { run, target, load, idx, E };
