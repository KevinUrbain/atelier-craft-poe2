/* Vérification indépendante : on joue la politique du moteur sur de vrais objets (affixes tirés un par un). */
const { target, load, idx, E } = require('./test_engine.js');
const OFF = (process.argv[3] || '').split(',').filter(Boolean);
const FL = { 'Orb of Transmutation': [0, 44, 70], 'Orb of Augmentation': [0, 44, 70], 'Regal Orb': [0, 35, 50], 'Exalted Orb': [0, 35, 50], 'Chaos Orb': [0, 35, 50] };
function sim(cls, group, list, runs, flex) {
  const mods = load(cls), gs = E.groupMods(mods), T = list.map(l => target(gs, ...l)), goal = flex ? flex : undefined, ilvl = 82, base = 0.02, CAP = group === 'jewel' ? 2 : 3;
  const conf = { mods, ilvl, group, cls, prices: idx.prices, baseCost: base, targets: T, goal, disabled: OFF }, extra = [];
  let S = E.solve(conf);
  const N = mods.filter(m => m.k === 'n' && m.l <= ilvl), D = mods.filter(m => m.k === 'd');
  const is = (m, t) => m.k === t.k && m.s === t.s && m.f === t.f && m.g === t.g && m.l >= t.minLevel;
  const costs = []; const pick = a => { let r = Math.random() * a.reduce((s, m) => s + m.w, 0); for (const m of a) if ((r -= m.w) <= 0) return m; return a[a.length - 1]; };
  const elig = F => { const by = {}; N.forEach(m => (by[m.s + m.f + m.g] ||= []).push(m)); return Object.values(by).flatMap(l => { const e = l.filter(m => m.l >= F); if (e.length) return e; const t = Math.max(...l.map(m => m.l)); return l.filter(m => m.l === t); }); };
  const cache = {}; const pool = F => cache[F] ||= elig(F);
  let total = 0, steps = 0;
  for (let r = 0; r < runs; r++) {
    let it = null; const t0 = total; const fresh = () => { it = { r: 0, a: [] }; total += base; }; fresh();
    const add = (F, side, cap, tag) => { const c = s => it.a.filter(m => m.s === s).length; const P = pool(F).filter(m => (!side || m.s === side) && c(m.s) < cap && !it.a.some(x => x.f === m.f)); if (P.length) it.a.push({ ...pick(tag ? P.map(m => m.tags && m.tags.includes(tag) ? { ...m, w: m.w * 5 } : m) : P) }); };
    const rem = (side, f) => { const c = it.a.filter(m => !m.fr && (!side || m.s === side) && (!f || f(m))); const x = c[Math.random() * c.length | 0]; it.a.splice(it.a.indexOf(x), 1); };
    for (let g = 0; g < 1e6; g++) {
      steps++;
      const st = { r: it.r, m: 0, k: 0, p: 0, s: 0, f: 0, d: 0, c: 0 };
      for (const m of it.a) { const i = T.findIndex((t, i) => m.es === i || is(m, t)); if (i >= 0) { st.m |= 1 << i; if (m.fr) st.f = i + 1; if (m.de) st.d = i + 1; if (m.cr) st.c = i + 1; } else { st[m.s]++; const b = T.findIndex(t => t.f === m.f && t.s === m.s), k = b >= 0 ? E.JB + b : m.s === 'p' ? E.JP : E.JS; if (b >= 0) st.k |= 1 << b; if (m.de) st.d = k; if (m.cr) st.c = k; if (m.fr) st.f = k; } }
      let id = S.ids.get(S.M.enc(st)); const gen = c => c >= E.JB ? (T[c - E.JB].s === 'p' ? E.JP : E.JS) : c;
      if (id == null && st.k && (it.w = (it.w || 0) + 1) <= 20) id = S.ids.get(S.M.enc({ ...st, k: 0, f: gen(st.f), d: gen(st.d), c: gen(st.c) }));   // recette générale ; calcul exact, comme dans « Mon objet », si l'objet stagne
      if (id == null) { if (!st.k) throw Error('état inconnu ' + JSON.stringify(st)); extra.push(st); S = E.solve(conf, extra); id = S.ids.get(S.M.enc(st)); }
      if (!S.acts[id]) break; const d = E.describe(S, id); if (d.restart) { fresh(); continue; }
      total += d.cost; const n = Object.keys(d.mats), om = x => n.some(y => y.includes(x)), side = om('Sinistral') ? 'p' : om('Dextral') ? 's' : null;
      const orb = n[0], bk = Object.keys(FL).find(k => orb.endsWith(k)), F = bk ? FL[bk][orb.startsWith('Perfect') ? 2 : orb.startsWith('Greater') ? 1 : 0] : 0;
      if (d.type === 'transmute') { it.r = 1; add(F, null, 1); } else if (d.type === 'augment') add(F, null, 1);
      else if (d.type === 'alchemy') { it.r = 2; for (let k = 0; k < 4; k++) add(0, null, CAP); }
      else if (d.type === 'regal') { it.r = 2; add(F, side, CAP); }
      else if (d.type === 'exalt') { add(F, side, CAP); if (om('Greater Exaltation')) add(F, side, CAP); }
      else if (d.type === 'catalyse') { const c = n.find(x => /Catalyst$/.test(x)); add(F, side, CAP, Object.keys(E.CATALYST).find(k => E.CATALYST[k] === c)); }
      else if (d.type === 'annul') rem(side, om('of Light') ? m => m.de : null);
      else if (d.type === 'chaos') { if (om('Whittling')) { const c = it.a.filter(m => !m.fr).sort((a, b) => a.l - b.l)[0]; it.a.splice(it.a.indexOf(c), 1); } else rem(side); add(F, null, CAP); }
      else if (d.type === 'essence' || d.type === 'pessence') { const i = Math.log2(d.outs.map(o => o.gain).find(Boolean)); it.r = 2; if (d.type === 'pessence') { const full = it.a.filter(m => m.s === T[i].s).length >= CAP; rem(side || (full ? T[i].s : null)); } const e = E.essencesFor(mods, T[i]).find(e => e.name === orb); if (Math.random() < e.p) it.a.push({ ...T[i], l: T[i].minLevel, es: i, cr: 1 }); else it.a.push({ k: 'x', s: T[i].s, f: 'zz', l: 50, cr: 1 }); }
      else if (d.type === 'fracture') { const c = it.a.filter(m => !m.de); const x = c[Math.random() * c.length | 0]; if (T.some((t, i) => x.es === i || is(x, t))) x.fr = 1; else fresh(); }
      else if (d.type === 'desecrate') { let c = s => it.a.filter(m => m.s === s).length, s = side || (c('p') < CAP && c('s') < CAP ? 'ps'[Math.random() * 2 | 0] : c('p') < CAP ? 'p' : c('s') < CAP ? 's' : 'ps'[Math.random() * 2 | 0]); if (c(s) >= CAP) rem(s); const F2 = orb.startsWith('Ancient') ? 40 : 0; const opts = []; for (let k = 0; k < (om('Echoes') ? 2 : 1); k++) { let ex = [...new Map(D.filter(m => m.s === s).map(m => [m.t, m])).values()]; const u = Math.random(), nx = Math.min(ex.length, u < .85 ? 1 : u < .99 ? 2 : 3), ld = om('Liege') ? 'amanamu' : om('Sovereign') ? 'ulaman' : om('Blackblooded') ? 'kurgal' : null; for (let q = 0; q < nx; q++) { const c = ld && !q && ex.some(m => m.lord === ld) ? ex.filter(m => m.lord === ld) : ex, y = c[Math.random() * c.length | 0]; opts.push(y); ex = ex.filter(m => m !== y); } let P = pool(F2).filter(m => m.s === s && !it.a.some(x => x.f === m.f)); for (let q = nx; q < 3; q++) { const y = pick(P); opts.push(y); P = P.filter(m => m !== y); } } const h = opts.find(m => T.some(t => is(m, t))) || opts[0]; it.a.push({ ...h, de: 1 }); }
      else if (d.type === 'forge') { const M = S.M, nd = [0, 1].map(k => { let q = 0; T.forEach((t, i) => { if (M.goal.req >> i & 1 && !(st.m >> i & 1) && M.side[i] === k) q++; }); for (const g of M.goal.any) if (g.s === k) q += Math.max(0, g.n - E.pop(st.m & g.mask)); return q; });
        const hit = m => T.some((t, i) => m.es === i || is(m, t)), mk = it.a.filter(m => !m.de && !hit(m) && nd[m.s === 'p' ? 0 : 1] > 0), F3 = [0, 35, 50][Math.max(...Object.values(E.FORGE).map(l => l.indexOf(orb)))];
        it.a = it.a.filter(m => !mk.includes(m)); for (const m of mk) add(F3, m.s, CAP); let mm = 0; for (const m of it.a) { const i = T.findIndex((t, i) => m.es === i || is(m, t)); if (i >= 0) mm |= 1 << i; } if (!M.isGoal(mm)) fresh(); }
      else throw Error('type ' + d.type);
    }
    costs.push(total - t0);
  }
  const R = E.risk(S), q = p => costs[Math.floor(p * costs.length)]; costs.sort((a, b) => a - b);
  console.log('   médiane/90 %  moteur', (R.q[100] + base).toFixed(2), (R.q[180] + base).toFixed(2), ' simulation', q(.5).toFixed(2), q(.9).toFixed(2), 'états', S.N);
  console.log(cls, T.map(t => t.t).join(' | '), '\n   moteur', S.x.toFixed(3) + '+base', (S.x + base).toFixed(3), ' simulation', (total / runs).toFixed(3), `(${runs} objets, ${(steps / runs).toFixed(0)} actions/objet)`);
}
const w = process.argv[2], any = (s, n, ...i) => ({ s, n, mask: i.reduce((a, b) => a | 1 << b, 0) }), req = (...i) => i.reduce((a, b) => a | 1 << b, 0);
const RES = [['s', /to Fire Res/, 2], ['s', /to Cold Res/, 2], ['s', /to Lightning Res/, 2], ['s', /to Chaos Res/, 2]];
if (w === '1') sim('Rings', 'jewellery', [['p', /maximum Life/, 2], ['s', /to Fire Res/, 2], ['s', /to Cold Res/, 2]], 1200);
if (w === '2') sim('Boots_dex', 'armour', [['p', /Movement Speed/, 1], ['p', /maximum Life$/, 2], ['s', /to Fire Res/, 2], ['s', /to Chaos Res/, 2]], 300);
if (w === '3') sim('Rings', 'jewellery', [['p', /maximum Life/, 2], ...RES], 2500, { req: req(0), any: [any(1, 2, 1, 2, 3, 4)] });
if (w === '4') sim('Boots_dex', 'armour', [['p', /Movement Speed/, 2], ['p', /maximum Life$/, 3], ...RES], 1200, { req: req(0), any: [any(1, 2, 2, 3, 4, 5)] });
if (w === '5') sim('Bows', 'weapon', [['p', /^#% increased Physical Damage$/, 2], ['p', /^Adds # to # Physical/, 2], ['p', /Physical Damage \/ #/, 2], ['s', /Attack Speed/, 2], ['s', /Critical Damage/, 2], ['s', /Critical Hit/, 2]], 500, { req: 0, any: [any(0, 2, 0, 1, 2), any(1, 1, 3, 4, 5)] });
if (w === '7') sim('Boots_dex', 'armour', [['p', /Movement Speed/, 2], ['p', /maximum Life$/, 2], ['p', /^#% increased Evasion Rating$/, 2], ['s', /to Fire Res/, 2]], 250);
if (w === '8') sim('Rings', 'jewellery', [['p', /maximum Life/, 2], ['s', /to Fire and Chaos/, 1, 'd'], ['s', /to Cold Res/, 2]], 1000);
if (w === '9') sim('Sceptres', 'weapon', [['p', /^#% increased Spirit$/, 2], ['s', /Allies.*Attack Speed/, 2], ['p', /Allies in your Presence deal #% increased/, 2]], 500);
if (w === '6') sim('Ruby', 'jewel', [['p', /increased Attack Damage/, 1], ['p', /Penetrates/, 1], ['s', /Critical Damage/, 1], ['s', /Armour Break Duration/, 1]], 1500, { req: 0, any: [any(0, 1, 0, 1), any(1, 1, 2, 3)] });
