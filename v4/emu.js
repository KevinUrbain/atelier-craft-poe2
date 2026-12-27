/* Règles du simulateur : un objet, une currency, un tirage. Aucun calcul de recette ici.
   plan() décrit ce que fait une currency ; apply() le tire au sort et odds() en calcule les chances exactes,
   à partir de la même description. Hypothèses communes avec engine.js : voir README.md. */
(function (root) {
  'use strict';
  const E = root.PoeEngine, nums = E.nums, CATA_Q = 20, CATA_MUL = 1 + .2 * CATA_Q;
  const PRE = ['', 'Greater ', 'Perfect '], BONE = { weapon: 'Jawbone', armour: 'Rib', jewellery: 'Collarbone', jewel: 'Cranium' };
  const LORDS = { 'Omen of the Liege': 'amanamu', 'Omen of the Sovereign': 'ulaman', 'Omen of the Blackblooded': 'kurgal' };
  const EXCL = [[.85, 1], [.14, 2], [.01, 3]];
  const both = x => [`Omen of Sinistral ${x}`, `Omen of Dextral ${x}`];

  function make(mods, cls, ilvl) {
    const group = cls.group, max = group === 'jewel' ? 2 : 3, byG = new Map(), pools = {}, at = new Map(mods.map((m, i) => [m, i]));
    for (const m of mods) if (m.k === 'n' && m.l <= ilvl) { const k = m.s + m.f + m.g; if (!byG.has(k)) byG.set(k, []); byG.get(k).push(m); }
    /* Familles tirables à partir d'un niveau minimal. Une stat sans tier assez haut garde son meilleur tier. */
    function pool(F, tag) {
      const key = F + (tag || ''); if (pools[key]) return pools[key]; const fam = new Map();
      for (const l of byG.values()) {
        const top = Math.max(...l.map(m => m.l)), el = l.filter(m => m.l >= F || top < F && m.l === top);
        for (const m of el) { const w = m.w * (tag && m.tags?.includes(tag) ? CATA_MUL : 1); if (!(w > 0)) continue; const k = m.s + m.f; if (!fam.has(k)) fam.set(k, { s: m.s, f: m.f, W: 0, l: [] }); const x = fam.get(k); x.W += w; x.l.push([m, w]); }
      }
      return pools[key] = [...fam.values()];
    }
    const uniq = k => s => { const seen = new Set(); return mods.filter(m => m.k === k && m.s === s && m.l <= ilvl && !seen.has(m.t) && seen.add(m.t)); };
    return { mods, cls, group, ilvl, max, pool, at, des: uniq('d'), alt: uniq('o'), list: null };
  }
  const M = (c, e) => e.i < 0 ? { k: 'x', s: e.s, f: '?', g: 'Affixe non reconnu', t: 'Affixe non reconnu', l: 50 } : c.mods[e.i];
  const count = (c, it, s) => it.a.filter(e => !s || M(c, e).s === s).length;
  const cap = (c, it) => it.r === 2 ? c.max : it.r;

  /* Currencies utilisables sur cette classe d'objet. rm : l'essence retire un affixe avant d'ajouter le sien. */
  function orbs(c) {
    if (c.list) return c.list; const L = [], add = (cat, n, o) => L.push({ cat, n, om: [], ...o });
    const tri = (cat, name, type, fl, om) => fl.forEach((F, i) => F <= c.ilvl && add(cat, PRE[i] + name, { type, F, om }));
    tri('Base Magic', 'Orb of Transmutation', 'transmute', [0, 44, 70], []); tri('Base Magic', 'Orb of Augmentation', 'augment', [0, 44, 70], []);
    tri('Passer en Rare', 'Regal Orb', 'regal', [0, 35, 50], both('Coronation')); add('Passer en Rare', 'Orb of Alchemy', { type: 'alchemy', F: 0 });
    const cata = c.group === 'jewel' || c.group === 'jewellery' && c.cls.id !== 'Belts';
    tri('Ajouter', 'Exalted Orb', 'exalt', [0, 35, 50], [...both('Exaltation'), 'Omen of Greater Exaltation', ...(cata ? ['Omen of Catalysing Exaltation'] : [])]);
    add('Retirer, remplacer, fixer', 'Orb of Annulment', { type: 'annul', om: [...both('Annulment'), 'Omen of Light'] });
    tri('Retirer, remplacer, fixer', 'Chaos Orb', 'chaos', [0, 35, 50], ['Omen of Whittling', ...both('Erasure')]);
    add('Retirer, remplacer, fixer', 'Fracturing Orb', { type: 'fracture' }); add('Retirer, remplacer, fixer', 'Divine Orb', { type: 'divine' });
    const B = BONE[c.group], om = [...both('Necromancy'), ...(c.group === 'weapon' || c.group === 'jewellery' ? Object.keys(LORDS).filter(o => ['p', 's'].some(s => c.des(s).some(m => m.lord === LORDS[o]))) : []), 'Omen of Abyssal Echoes'];
    if (c.group === 'jewel') add('Desecration', 'Preserved Cranium', { type: 'desecrate', F: 0, om });
    else { if (c.ilvl <= 64) add('Desecration', 'Gnawed ' + B, { type: 'desecrate', F: 0, om }); add('Desecration', 'Preserved ' + B, { type: 'desecrate', F: 0, om }); if (c.ilvl >= 40) add('Desecration', 'Ancient ' + B, { type: 'desecrate', F: 40, om }); }
    if (c.group === 'jewellery' && (c.alt('p').length || c.alt('s').length)) add('Desecration', 'Altered Collarbone', { type: 'desecrate', F: 0, alt: 1, om: [...both('Necromancy'), 'Omen of Abyssal Echoes'] });
    const ess = new Map(); for (const m of c.mods) if (m.k === 'e' && !/Mark of the Abyssal/.test(m.t)) { if (!ess.has(m.n)) ess.set(m.n, []); ess.get(m.n).push(m); }
    for (const [n, l] of [...ess].sort((a, b) => a[0].localeCompare(b[0]))) add(l[0].rm ? 'Essences sur un objet Rare, Alloys' : 'Essences sur un objet Magic', n, { type: l[0].rm ? 'pessence' : 'essence', give: l, om: l[0].rm ? both('Crystallisation') : [] });
    return c.list = L;
  }
  const orb = (c, n) => orbs(c).find(o => o.n === n);
  /* Omens incompatibles entre eux : un seul côté, un seul seigneur, et Whittling ou Light vont seuls. */
  const kindOf = o => /Sinistral|Dextral|Whittling|of Light/.test(o) ? 'side' : LORDS[o] ? 'lord' : o;
  const mats = act => { const m = { [act.n]: 1 }; for (const o of act.om || []) m[o] = 1; if (act.cat && act.om?.includes('Omen of Catalysing Exaltation')) m[act.cat] = CATA_Q; return m; };
  const cost = (act, prices) => Object.entries(mats(act)).reduce((a, [n, q]) => a + (prices[n] == null ? NaN : prices[n] * q), 0);
  const catalysts = c => { const tags = new Set(c.mods.filter(m => m.k === 'n').flatMap(m => m.tags || [])); return Object.keys(E.CATALYST).filter(t => tags.has(t)).map(t => (c.group === 'jewel' ? 'Refined ' : '') + E.CATALYST[t]); };
  const tagOf = cat => cat && Object.keys(E.CATALYST).find(t => cat.endsWith(E.CATALYST[t]));

  /* Ce que fait la currency : { no } si elle ne s'applique pas, sinon
     pre : objets possibles après le retrait, puis soit add (n tirages), soit give (affixe garanti), soit reveal (3 choix). */
  function plan(c, it, act) {
    const o = orb(c, act.n); if (!o) return { no: 'Pas disponible à cet item level' };
    const om = act.om || [], has = x => om.some(y => y.includes(x)), side = has('Sinistral') ? 'p' : has('Dextral') ? 's' : null, sName = { p: 'préfixe', s: 'suffixe' };
    const n = it.a.length, room = s => count(c, it, s) < c.max, free = it.a.filter(e => !e.fr), no = t => ({ no: t }), T = o.type;
    const drop = l => l.map(e => [1 / l.length, { r: it.r, a: it.a.filter(x => x !== e) }]), of = s => free.filter(e => M(c, e).s === s);
    if (T === 'transmute') return it.r ? no('Il faut un objet Normal') : { pre: [[1, { r: 1, a: [] }]], add: { n: 1, F: o.F } };
    if (T === 'alchemy') return it.r === 2 ? no('Il faut un objet Normal ou Magic') : { pre: [[1, { r: 2, a: [] }]], add: { n: 4, F: 0 } };
    if (T === 'divine') return n ? { pre: [[1, it]], divine: 1 } : no('L’objet n’a pas d’affixe');
    if (T === 'augment') return it.r !== 1 ? no('Il faut un objet Magic') : n >= 2 ? no('Les 2 emplacements sont pris') : { pre: [[1, it]], add: { n: 1, F: o.F } };
    if (T === 'regal') return it.r !== 1 ? no('Il faut un objet Magic') : { pre: [[1, { ...it, r: 2 }]], add: { n: 1, F: o.F, side } };
    if (T === 'essence') return it.r !== 1 ? no('Il faut un objet Magic') : it.a.some(e => o.give.every(g => g.f === M(c, e).f)) ? no('L’objet a déjà cet affixe') : { pre: [[1, { ...it, r: 2 }]], give: o.give };
    if (T === 'annul') {
      if (!it.r) return no('Il faut un objet Magic ou Rare'); if (it.r === 1 && om.length) return no('Ces omens demandent un objet Rare');
      const l = has('of Light') ? free.filter(e => e.de) : side ? of(side) : free; return l.length ? { pre: drop(l) } : no(has('of Light') ? 'Pas d’affixe Desecrated' : `Aucun ${side ? sName[side] : 'affixe'} à retirer`);
    }
    if (it.r !== 2) return no('Il faut un objet Rare');
    if (T === 'exalt') {
      if (side ? !room(side) : !room('p') && !room('s')) return no(side ? `Pas de place pour un ${sName[side]}` : 'Les emplacements sont pris');
      const left = side ? c.max - count(c, it, side) : 2 * c.max - n, two = has('Greater Exaltation'); if (two && left < 2) return no('Omen of Greater Exaltation : il faut 2 places libres');
      const cat = has('Catalysing'); if (cat && !tagOf(act.cat)) return no('Choisis un Catalyst');
      return { pre: [[1, it]], add: { n: two ? 2 : 1, F: o.F, side, tag: cat ? tagOf(act.cat) : null } };
    }
    if (T === 'chaos') {
      let l = side ? of(side) : free; if (!l.length) return no(`Aucun ${side ? sName[side] : 'affixe'} à remplacer`);
      if (has('Whittling')) { const lo = Math.min(...l.map(e => M(c, e).l)); l = l.filter(e => M(c, e).l === lo); }
      return { pre: drop(l), add: { n: 1, F: o.F } };
    }
    if (T === 'pessence') {
      if (it.a.some(e => e.cr)) return no('Un seul affixe crafted par objet'); if (it.a.some(e => o.give.every(g => g.f === M(c, e).f))) return no('L’objet a déjà cet affixe');
      const br = o.n === 'Essence of the Breach'; if (br && it.a.some(e => e.fr)) return no('L’objet a déjà un affixe Fractured');
      const s = o.give[0].s, full = !room(s); if (full && side && side !== s) return no(`Pas de place pour un ${sName[s]}`);
      const l = side || full ? of(side || s) : free; return l.length ? { pre: drop(l), give: o.give, br } : no('Aucun affixe à retirer');
    }
    if (T === 'fracture') {
      if (it.a.some(e => e.fr)) return no('L’objet a déjà un affixe Fractured'); const l = it.a.filter(e => !e.de); if (l.length < 4) return no('Il faut 4 affixes, sans compter le Desecrated');
      return { pre: l.map(e => [1 / l.length, { r: 2, a: it.a.map(x => x === e ? { ...x, fr: 1 } : x) }]), fracture: 1 };
    }
    // desecrate
    if (it.a.some(e => e.de)) return no('Un seul affixe Desecrated par objet');
    const sides = side ? [side] : ['p', 's'].some(room) ? ['p', 's'].filter(room) : ['p', 's'], pre = [], lord = LORDS[om.find(x => LORDS[x])] || null;
    for (const s of sides) { if (room(s)) pre.push([1 / sides.length, it, s]); else { const l = of(s); if (!l.length) return no('Aucun affixe à remplacer'); for (const [p, x] of drop(l)) pre.push([p / sides.length, x, s]); } }
    if (lord && !sides.some(s => c.des(s).some(m => m.lord === lord))) return no('Ce seigneur n’a pas d’affixe de ce côté');
    return { pre, reveal: { F: o.F, lord, alt: !!o.alt, echo: has('Echoes') } };
  }

  /* ---------- tirage ---------- */
  const roll = l => { let r = Math.random() * l.reduce((a, x) => a + x[0], 0); for (const x of l) if ((r -= x[0]) <= 0) return x; return l[l.length - 1]; };
  /* Valeur obtenue dans la fourchette du tier. */
  const value = t => t.replace(/\((-?[\d.]+)–(-?[\d.]+)\)/g, (_, a, b) => { const d = Math.max(...[a, b].map(x => (x.split('.')[1] || '').length)), k = 10 ** d, lo = Math.round(Math.min(+a, +b) * k), hi = Math.round(Math.max(+a, +b) * k); return ((lo + Math.floor(Math.random() * (hi - lo + 1))) / k).toFixed(d); }).replace(/\+-/g, '-');
  const entry = (c, m, more) => ({ i: c.at.get(m), v: value(m.t), ...more });
  function open(c, it, add) {
    const fam = new Set(it.a.map(e => M(c, e).f)), lim = cap(c, it), ok = {}; for (const s of ['p', 's']) ok[s] = (!add.side || add.side === s) && count(c, it, s) < lim;
    return c.pool(add.F, add.tag).filter(x => ok[x.s] && !fam.has(x.f));
  }
  function draw(c, it, add) { const l = open(c, it, add); if (!l.length) return it; const f = roll(l.map(x => [x.W, x]))[1], m = roll(f.l.map(([m, w]) => [w, m]))[1]; return { r: it.r, a: [...it.a, entry(c, m)] }; }
  const normals = (c, it, F, s) => c.pool(F).filter(x => x.s === s && !it.a.some(e => M(c, e).f === x.f)).flatMap(x => x.l);
  const mixOf = (nE, alt) => { const l = !nE ? [[1, 0]] : alt ? [[1, 1]] : EXCL.filter(e => e[1] <= nE), t = l.reduce((a, e) => a + e[0], 0); return l.map(e => [e[0] / t, e[1]]); };
  function three(c, it, s, R) {
    let ex = (R.alt ? c.alt : c.des)(s), P = normals(c, it, R.F, s); const n = roll(mixOf(ex.length, R.alt))[1], out = [];
    for (let k = 0; k < n; k++) { const l = R.lord && !k && ex.some(m => m.lord === R.lord) ? ex.filter(m => m.lord === R.lord) : ex, m = l[Math.random() * l.length | 0]; out.push(m); ex = ex.filter(x => x !== m); }
    while (out.length < 3 && P.length) { const m = roll(P.map(([m, w]) => [w, m]))[1]; out.push(m); P = P.filter(x => x[0] !== m); }
    return out.map(m => entry(c, m, { de: 1 }));
  }
  /* Renvoie { item } ou, pour une désécration, { item, options, again } : le joueur choisit une des 3 options. */
  function apply(c, it, act) {
    const P = plan(c, it, act); if (P.no) return { no: P.no }; const p = roll(P.pre); let x = p[1];
    if (P.add) for (let k = 0; k < P.add.n; k++) x = draw(c, x, P.add);
    if (P.give) { const m = P.give[Math.random() * P.give.length | 0]; if (!x.a.some(e => M(c, e).f === m.f)) x = { r: 2, a: [...x.a, entry(c, m, { cr: 1, ...(P.br ? { fr: 1 } : {}) })] }; }
    if (P.divine) x = { r: x.r, a: x.a.map(e => e.fr || e.i < 0 ? e : { ...e, v: value(M(c, e).t) }) };
    if (P.reveal) return { item: x, options: three(c, x, p[2], P.reveal), side: p[2], R: P.reveal, again: P.reveal.echo ? () => three(c, x, p[2], P.reveal) : null };
    return { item: x };
  }
  const take = (it, o) => ({ r: it.r, a: [...it.a, o] });

  /* ---------- chances exactes ---------- */
  /* m convient-il à l'affixe voulu t ({ k, s, f, g, l, low }) ? Une essence compte si elle donne au moins ce tier. */
  const pcDef = g => /^#% increased (Armour|Evasion|Energy Shield)[^/]*$/.test(g);   // l'Essence of Enhancement augmente la défense propre à la base
  const same = (m, t) => m.g === t.g || m.f === 'DefencesPercent' && pcDef(m.g) && pcDef(t.g);
  const fits = (m, t) => m.s === t.s && m.f === t.f && (m.k === t.k ? m.g === t.g && m.l >= t.l : m.k === 'e' && t.k === 'n' && same(m, t) && (() => { const n = nums(m.t); return (n.length > 1 ? (n[0] + n[1]) / 2 : n[0] || 0) >= t.low; })());
  const have = (c, it, want) => want.map(t => it.a.some(e => fits(M(c, e), t)));
  /* Probabilité de n'obtenir aucun affixe de W (fonction affixe → booléen) en n tirages successifs. */
  function none(c, it, add, W) {
    const lim = cap(c, it), sz = { p: count(c, it, 'p'), s: count(c, it, 's') }, L = open(c, it, add).map(x => ({ s: x.s, f: x.f, W: x.W, miss: x.l.reduce((a, [m, w]) => a + (W(m) ? 0 : w), 0) }));
    const sum = { p: 0, s: 0 }; for (const x of L) sum[x.s] += x.W;
    const miss = { p: 0, s: 0 }; for (const x of L) miss[x.s] += x.miss;
    const out = new Set();
    const go = n => {
      let t = 0, m = 0; for (const s of ['p', 's']) if (sz[s] < lim) { t += sum[s]; m += miss[s]; }
      if (t <= 1e-9) return 1; if (n === 1) return m / t; let r = 0;
      for (const x of L) if (x.miss > 0 && sz[x.s] < lim && !out.has(x.f)) {
        const same = L.filter(y => y.f === x.f); out.add(x.f); sz[x.s]++; for (const y of same) { sum[y.s] -= y.W; miss[y.s] -= y.miss; }
        r += x.miss / t * go(n - 1); out.delete(x.f); sz[x.s]--; for (const y of same) { sum[y.s] += y.W; miss[y.s] += y.miss; }
      }
      return r;
    };
    return go(add.n);
  }
  /* Probabilité qu'aucune des 3 options révélées ne soit dans W. */
  function noneRevealed(c, it, s, R, W) {
    const ex = (R.alt ? c.alt : c.des)(s), P = normals(c, it, R.F, s), T = P.reduce((a, x) => a + x[1], 0), bad = P.filter(x => !W(x[0])).map(x => x[1]), B = bad.reduce((a, w) => a + w, 0);
    const norm = n => { const go = (k, gone, from) => { if (!k) return 1; const t = T - gone, b = B - gone; if (t <= 1e-9 || k > P.length) return 1; if (k === 1) return Math.max(0, b / t); let r = 0; for (let i = 0; i < bad.length; i++) if (!from.includes(i)) r += bad[i] / t * go(k - 1, gone + bad[i], [...from, i]); return r; }; return go(n, 0, []); };
    const noEx = n => { const seq = (l, k) => { let r = 1, a = l.length, b = l.filter(m => !W(m)).length; for (; k > 0; k--, a--, b--) r *= a > 0 ? Math.max(0, b) / a : 1; return r; };
      const L = R.lord ? ex.filter(m => m.lord === R.lord) : []; if (!n) return 1; if (!L.length) return seq(ex, n);
      let r = 0; for (const m of L) if (!W(m)) r += seq(ex.filter(x => x !== m), n - 1) / L.length; return r; };
    const q = mixOf(ex.length, R.alt).reduce((a, [p, n]) => a + p * noEx(n) * norm(3 - n), 0); return R.echo ? q * q : q;
  }
  /* gain : au moins un affixe voulu en plus ; loss : un affixe voulu retiré ; each : chance pour chaque affixe voulu manquant. */
  function odds(c, it, act, want) {
    const P = plan(c, it, act); if (P.no) return { no: P.no }; const had = have(c, it, want), miss = want.filter((t, i) => !had[i]);
    const p = W => { let r = 0; for (const [q, x, s] of P.pre) r += q * (P.add ? 1 - none(c, x, P.add, W) : P.reveal ? 1 - noneRevealed(c, x, s, P.reveal, W) : P.give ? P.give.filter(W).length / P.give.length : 0); return r; };
    const lost = P.fracture ? 0 : P.pre.reduce((a, [q, x]) => a + (have(c, x, want).some((h, i) => had[i] && !h) ? q : 0), 0);
    if (P.fracture) return { fracture: P.pre.reduce((a, [q, x]) => a + (want.some(t => x.a.some(e => e.fr && fits(M(c, e), t))) ? q : 0), 0), gain: 0, loss: 0, each: [] };
    return { gain: miss.length ? p(m => miss.some(t => fits(m, t))) : 0, loss: lost, each: had.map((h, i) => h ? null : p(m => fits(m, want[i]))), adds: !!(P.add || P.reveal || P.give) };
  }
  /* Ce qui peut tomber : chance de chaque stat, avec le détail par tier. approx : tirages multiples estimés sur 20 000 essais. */
  function table(c, it, act) {
    const P = plan(c, it, act); if (P.no) return { no: P.no }; const acc = new Map(), put = (m, p) => { if (p > 0) acc.set(m, (acc.get(m) || 0) + p); };
    let approx = false;
    if (P.give) P.give.forEach(m => put(m, 1 / P.give.length));
    else if (P.add && P.add.n > 2) { approx = true; const N = 20000; for (let k = 0; k < N; k++) { let x = P.pre[0][1]; for (let j = 0; j < P.add.n; j++) x = draw(c, x, P.add); for (const e of x.a) put(M(c, e), 1 / N); } }
    else if (P.add) for (const [q, x] of P.pre) {
      const L = open(c, x, P.add), T = L.reduce((a, f) => a + f.W, 0); for (const f of L) for (const [m, w] of f.l) put(m, q * w / T);
      if (P.add.n === 2) for (const f of L) { const y = { r: 2, a: [...x.a, { i: c.at.get(f.l[0][0]) }] }, L2 = open(c, y, P.add), T2 = L2.reduce((a, g) => a + g.W, 0); if (T2 > 0) for (const g of L2) for (const [m, w] of g.l) put(m, q * f.W / T * w / T2); }
    } else if (P.reveal) for (const [q, x, s] of P.pre) {
      const all = [...(P.reveal.alt ? c.alt : c.des)(s), ...normals(c, x, P.reveal.F, s).map(y => y[0])];
      if ((P.reveal.alt ? c.alt : c.des)(s).length) for (const m of all) put(m, q * (1 - noneRevealed(c, x, s, P.reveal, y => y === m)));
      else { approx = true; const N = 8000; for (let k = 0; k < N; k++) { const seen = new Set(three(c, x, s, P.reveal).concat(P.reveal.echo ? three(c, x, s, P.reveal) : []).map(e => M(c, e))); for (const m of seen) put(m, q / N); } }
    }
    return { approx, reveal: !!P.reveal, list: [...acc] };
  }

  /* Rejoue une suite d'actions sur n bases neuves. step.stop : on jette la base si l'étape n'a rien apporté. */
  function tries(c, start, steps, want, n, acc) {
    const A = acc || { n: 0, win: 0, bases: 0, spent: steps.map(() => 0), reach: steps.map(() => 0), got: want.map(() => 0) };
    const score = it => have(c, it, want).filter(Boolean).length;
    for (let k = 0; k < n; k++) {
      let it = start, ok = true; A.n++;
      for (let j = 0; j < steps.length && ok; j++) {
        const before = score(it), R = apply(c, it, steps[j]); if (R.no) { ok = false; break; } A.reach[j]++;
        let x = R.item, need = have(c, x, want); if (R.options) { const best = l => l.find(e => want.some((t, i) => !need[i] && fits(M(c, e), t))); let o = best(R.options); if (!o && R.again) { const l = R.again(); o = best(l) || l[0]; } x = take(x, o || R.options[0]); }
        it = x; const now = score(it), adds = steps[j].adds; if (now === want.length && want.length && j < steps.length - 1 && !steps.slice(j + 1).some(s => /Fracturing|Divine/.test(s.n))) break;
        if (steps[j].stop && (adds ? now <= before : now < before)) ok = false;
      }
      const h = have(c, it, want); h.forEach((x, i) => { if (x) A.got[i]++; }); if (want.length && h.every(Boolean)) A.win++;
    }
    return A;
  }
  root.PoeEmu = { make, orbs, orb, plan, apply, three, take, odds, table, tries, have, fits, same, cost, mats, catalysts, kindOf, M, value, entry, count, cap };
})(typeof self !== 'undefined' ? self : globalThis);
