/* Moteur de craft Path of Exile 2 (1.0), version 3.
   Un craft est modélisé comme un processus de décision : chaque état décrit l'objet
   (affixes voulus déjà présents, affixes parasites, fracture, désécration, affixe "crafted"),
   chaque action est une currency avec ses omens. On cherche la suite d'actions qui minimise
   le coût moyen, reprise d'une nouvelle base comprise.
   Objectif : affixes obligatoires, plus éventuellement « au moins n parmi » de chaque côté.
   Voir README.md pour les hypothèses. */
(function (root) {
  'use strict';
  const NUM = /-?\d+(?:\.\d+)?/g;
  const nums = t => (t.replace(/(\d)–/g, '$1 ').match(NUM) || []).map(Number);
  const pop = m => { let n = 0; while (m) { n += m & 1; m >>= 1; } return n; };
  const FLOORS = { transmute: [0, 44, 70], augment: [0, 44, 70], regal: [0, 35, 50], exalt: [0, 35, 50], chaos: [0, 35, 50], forge: [0, 35, 50] };
  const PRE = ['', 'Greater ', 'Perfect '];
  const FORGE = {
    weapon: ['Crimson Iron', 'Sanguine Iron', 'Sovereign Iron'], armour: ['Scarlet Hide', 'Incurable Hide', 'Undying Hide'],
    jewellery: ['Vermilion Gold', 'Auric Gold', 'Eternal Gold'], jewel: ['Raw Bloodstone']
  };
  // Crimson Iron, Scarlet Hide et Vermilion Gold : item level 64 maximum. Aucune limite connue pour Raw Bloodstone ni pour les versions supérieures.
  const FORGE_MAX = 64, tooHigh = (group, i, ilvl) => i === 0 && group !== 'jewel' && ilvl > FORGE_MAX;
  const BONE = { weapon: 'Jawbone', armour: 'Rib', jewellery: 'Collarbone', jewel: 'Cranium' };
  const LORD = { amanamu: 'Omen of the Liege', ulaman: 'Omen of the Sovereign', kurgal: 'Omen of the Blackblooded' };

  // un état désigne un affixe par son numéro (1 à 8), un parasite préfixe (JP) ou suffixe (JS),
  // ou un parasite de la même famille qu'un affixe voulu, qui le bloque (JB + son indice)
  const MAXT = 8, JP = 10, JS = 11, JB = 12;
  /* Qualité de Catalyst par type d'affixe ; poids multiplié par 1 + 0,2 × qualité (chiffre communautaire). */
  const CATALYST = { life: 'Flesh Catalyst', mana: 'Neural Catalyst', defences: 'Carapace Catalyst', physical: "Uul-Netol's Catalyst", fire: "Xoph's Catalyst", cold: "Tul's Catalyst", lightning: "Esh's Catalyst", chaos: "Chayula's Catalyst", attack: 'Reaver Catalyst', caster: 'Sibilant Catalyst', speed: 'Skittering Catalyst', attribute: 'Adaptive Catalyst', minion: 'Necrotic Catalyst' };
  const EXCL = [[.85, 1], [.14, 2], [.01, 3]];   // [fréquence, nombre d'affixes exclusifs parmi les 3 options]
  const CATA_Q = 20, CATA_MUL = 1 + .2 * CATA_Q;

  /* Niveaux de skills sans poids publié (Wands, Staves, Sceptres, Traps) : on reprend la baisse par tier
     mesurée sur les Bows, Quarterstaves et Amulets, au lieu d'un poids identique à tous les tiers. */
  const SKILL_W = l => l >= 70 ? 100 : l >= 50 ? 250 : l >= 30 ? 500 : 750;
  const tuneWeights = mods => mods.map(m => m.k === 'n' && m.e === 2 && /Level of all/.test(m.t) ? { ...m, w: SKILL_W(m.l) } : m);

  /* Regroupe les affixes d'une classe : un groupe = même stat, tous ses tiers (T1 en premier). */
  function groupMods(mods) {
    const by = new Map();
    for (const m of mods) {
      if (m.k === 'c' || !m.g || /Mark of the Abyssal/.test(m.t)) continue;
      const kind = m.k === 'e' ? 'e' : m.k;
      const id = `${kind}|${m.s}|${m.f}|${m.g}`;
      if (!by.has(id)) by.set(id, { id, k: kind, s: m.s, f: m.f, g: m.g, tiers: [], lord: m.lord, tags: m.tags || [] });
      by.get(id).tiers.push(m);
    }
    const out = [];
    for (const g of by.values()) {
      g.tiers.sort((a, b) => b.l - a.l || (nums(b.t)[0] || 0) - (nums(a.t)[0] || 0));
      if (g.k === 'e') {
        // seules les essences sans équivalent dans le pool normal sont des affixes à part entière
        g.tiers = g.tiers.filter(t => t.rm); if (!g.tiers.length) continue;
        if (by.has(`n|${g.s}|${g.f}|${g.g}`)) continue;
        g.src = g.tiers[0].n;
      }
      out.push(g);
    }
    return out;
  }

  const isDefence = g => /^#% increased (Armour|Evasion|Energy Shield)[^/]*$/.test(g);
  /* Essences capables de donner l'affixe voulu au tier demandé. */
  function essencesFor(mods, target) {
    const out = new Map(), low = target.low;
    for (const m of mods) {
      if (m.k !== 'e' || m.s !== target.s || m.f !== target.f) continue;
      let p = 0;
      if (m.g === target.g) p = 1;
      else if (m.f === 'DefencesPercent' && isDefence(m.g) && isDefence(target.g)) p = 1;
      else if (/Strength, Dexterity or Intelligence/.test(m.t) && /^# to (Strength|Dexterity|Intelligence)$/.test(target.g)) p = 1 / 3;
      if (!p) continue;
      if (target.k === 'n') {
        const n = nums(m.t); const avg = n.length > 1 ? (n[0] + n[1]) / 2 : n[0];
        if (avg < low) continue;
      }
      if (!out.has(m.n)) out.set(m.n, { name: m.n, p, rm: !!m.rm });
    }
    return [...out.values()];
  }

  function buildModel(cfg) {
    const { mods, ilvl, group, prices, baseCost } = cfg;
    const off = new Set(cfg.disabled || []);
    const max = group === 'jewel' ? 2 : 3;
    const T = cfg.targets.map(t => ({ ...t }));
    const nT = T.length, full = (1 << nT) - 1;
    if (nT > MAXT) throw Error(`${MAXT} affixes au maximum`);
    const goal = cfg.goal || { req: full, any: [] };
    const isGoal = m => (m & goal.req) === goal.req && goal.any.every(g => pop(m & g.mask) >= g.n);
    const normal = mods.filter(m => m.k === 'n' && m.l <= ilvl);
    const byGroup = new Map();
    for (const m of normal) { const k = m.s + m.f + m.g; if (!byGroup.has(k)) byGroup.set(k, []); byGroup.get(k).push(m); }
    const price = n => prices[n];
    /* pools par plancher de niveau */
    const poolCache = {};
    function pool(F, tag) {
      const pk = F + (tag || ''); if (poolCache[pk]) return poolCache[pk];
      const fw = [new Map(), new Map()];
      const P = { W: [0, 0], fw, hit: T.map(() => 0) };
      for (const list of byGroup.values()) {
        let el = list.filter(m => m.l >= F);
        if (!el.length) { const top = Math.max(...list.map(m => m.l)); el = list.filter(m => m.l === top); }
        for (const m of el) {
          const s = m.s === 'p' ? 0 : 1; let mw = m.w;
          if (tag && m.tags && m.tags.includes(tag)) mw *= CATA_MUL;
          if (cfg.hitMul && m.e && T.some(t => t.k === 'n' && m.s === t.s && m.f === t.f && m.g === t.g)) mw *= cfg.hitMul;
          P.W[s] += mw; fw[s].set(m.f, (fw[s].get(m.f) || 0) + mw);
          T.forEach((t, i) => {
            if (t.k === 'n' && m.s === t.s && m.f === t.f && m.g === t.g) { if (m.l >= t.minLevel) P.hit[i] += mw; }
          });
        }
      }
      return poolCache[pk] = P;
    }
    const base = pool(0);
    // probabilité qu'un affixe parasite soit de niveau plus bas que les affixes voulus (Omen of Whittling)
    const lvT = T.map(t => t.k === 'n' ? t.minLevel : 65);
    function whittleQ(mask, fr) {
      let lo = 999; for (let i = 0; i < nT; i++) if (mask >> i & 1 && fr !== i + 1) lo = Math.min(lo, lvT[i]);
      if (lo === 999) return 1;
      let a = 0, b = 0; for (const list of byGroup.values()) for (const m of list) if (m.l >= Math.min(35, lo - 1)) { b += m.w; if (m.l < lo) a += m.w; }
      return b ? a / b : 1;
    }
    const wq = {}; const Q = (m, f) => wq[m * 20 + f] ?? (wq[m * 20 + f] = whittleQ(m, f));
    const side = T.map(t => t.s === 'p' ? 0 : 1);
    const jside = c => c >= JB ? side[c - JB] : c - JP;   // côté d'un parasite désigné par son code
    const famS = [0, 1].map(s => T.reduce((a, t, i) => base.fw[s].has(t.f) ? a | 1 << i : a, 0)), sideM = [0, 1].map(s => side.reduce((a, x, i) => x === s ? a | 1 << i : a, 0));
    /* Ce qui reste du pool quand le côté s porte déjà les affixes m, les parasites bloquants k et j autres parasites.
       Les parasites sont tirés un par un, dans des familles différentes : [probabilité, poids restant, affixes voulus bloqués]. */
    const leftMemo = new Map();
    function remain(F, tag, m, k, s, j) {
      const gone = (m | k) & famS[s], key = (((gone * 256 + (m & famS[s])) * 4 + j) * 2 + s) + '|' + F + (tag || ''); let L = leftMemo.get(key); if (L) return L;
      const P = pool(F, tag), out = new Set(); for (let i = 0; i < nT; i++) if (gone >> i & 1) out.add(T[i].f);
      let W = P.W[s]; for (const f of out) W -= P.fw[s].get(f) || 0;
      const fam = []; let sum = 0;
      for (const [f, w0] of base.fw[s]) {
        if (out.has(f)) continue; let w = w0, blk = 0;
        for (let i = 0; i < nT; i++) if (T[i].f === f && side[i] === s) { w -= base.hit[i]; blk |= 1 << i; }
        if (w > 1e-9) { fam.push([w, P.fw[s].get(f) || 0, blk]); sum += w; }
      }
      L = [[1, W, 0]];
      if (j === 1) L = fam.map(([w, v, b]) => [w / sum, W - v, b]);
      if (j >= 2) { L = []; for (let a = 0; a < fam.length; a++) for (let b = a + 1; b < fam.length; b++) { const [x, v, p] = fam[a], [y, z, q] = fam[b]; L.push([x / sum * y / (sum - x) + y / sum * x / (sum - y), W - v - z, p | q]); } }
      if (!L.length) L = [[1, W, 0]];
      leftMemo.set(key, L); return L;
    }
    const others = (o, s) => (s ? o.s : o.p) - pop((o.k || 0) & sideM[s]);
    const cnt = (mask, s) => { let n = 0; for (let i = 0; i < nT; i++) if (mask >> i & 1 && side[i] === s) n++; return n; };
    const ess = T.map(t => essencesFor(mods, t));
    const des = [0, 1].map(s => { const seen = new Set(); return mods.filter(m => m.k === 'd' && (m.s === 'p' ? 0 : 1) === s && m.l <= ilvl && !seen.has(m.t) && seen.add(m.t)); });
    const oth = [0, 1].map(s => mods.filter(m => m.k === 'o' && (m.s === 'p' ? 0 : 1) === s));
    const blood = mods.filter(m => m.k === 'b' && m.l <= ilvl);   // niveau 65 minimum

    const enc = o => (((((((o.r * 256 + o.m) * 256 + (o.k || 0)) * 4 + o.p) * 4 + o.s) * 20 + o.f) * 20 + o.d) * 20 + o.c);
    const dec = k => { const o = {}; o.c = k % 20; k = Math.floor(k / 20); o.d = k % 20; k = Math.floor(k / 20); o.f = k % 20; k = Math.floor(k / 20); o.s = k % 4; k = k >> 2; o.p = k % 4; k = k >> 2; o.k = k % 256; k = k >> 8; o.m = k % 256; o.r = k >> 8; return o; };
    const RESTART = -1;
    // k : affixes voulus bloqués par un tier trop bas ou une variante déjà présente. Connu seulement pour l'objet réel du joueur.
    const START = { r: 0, m: 0, k: 0, p: 0, s: 0, f: 0, d: 0, c: 0 };

    /* ajoute un affixe aléatoire ; renvoie une liste [prob, état] */
    // le tirage ne dépend que des affixes présents : on le garde en mémoire
    const slamMemo = new Map();
    function slam(o, F, only, cap, tag) {
      const id = ((((((o.m * 256 + (o.k || 0)) * 4 + o.p) * 4 + o.s) * 80 + F) * 3 + (only == null ? 2 : only)) * 2 + (cap ? 1 : 0)) * 16 + (tag ? 1 + cataTags.indexOf(tag) : 0);
      let l = slamMemo.get(id); if (l === undefined) slamMemo.set(id, l = slamRaw(o, F, only, cap, tag));
      if (!l) return null; const out = new Array(l.length);
      for (let k = 0; k < l.length; k++) { const e = l[k]; out[k] = [e[0], { r: o.r, m: e[1], k: o.k, p: e[2], s: e[3], f: o.f, d: o.d, c: o.c }]; }
      return out;
    }
    function slamRaw(o, F, only, cap, tag) {
      const P = pool(F, tag), c = cap || max, k = o.k || 0, L = [0, 1].map(s => (only == null || only === s) && cnt(o.m, s) + (s ? o.s : o.p) < c ? remain(F, tag, o.m, k, s, others(o, s)) : null);
      const mean = L.map(l => l ? l.reduce((a, e) => a + e[0] * e[1], 0) : 0), g = T.map(() => 0), miss = [0, 0];
      for (const s of [0, 1]) if (L[s]) for (const [q, W, blk] of L[s]) {
        const tot = W + mean[1 - s]; if (tot <= 1e-9) continue; let rest = W;
        for (let i = 0; i < nT; i++) if (side[i] === s && P.hit[i] && !((o.m | k | blk) >> i & 1)) { const h = Math.min(P.hit[i], rest); g[i] += q * h / tot; rest -= h; }
        miss[s] += q * Math.max(rest, 0) / tot;
      }
      const sum = g.reduce((a, b) => a + b, miss[0] + miss[1]); if (sum <= 0) return null; const out = [];
      for (let i = 0; i < nT; i++) if (g[i] > 0) out.push([g[i] / sum, o.m | 1 << i, o.p, o.s]);
      if (miss[0] > 1e-9) out.push([miss[0] / sum, o.m, o.p + 1, o.s]);
      if (miss[1] > 1e-9) out.push([miss[1] / sum, o.m, o.p, o.s + 1]);
      return out;
    }
    const drop = (o, i) => ({ r: o.r, m: o.m & ~(1 << i), k: o.k, p: o.p, s: o.s, f: o.f, d: o.d === i + 1 ? 0 : o.d, c: o.c === i + 1 ? 0 : o.c });
    // retire le parasite qui bloque l'affixe voulu i
    const unblock = (o, i) => { const key = side[i] ? 's' : 'p'; return { ...o, [key]: o[key] - 1, k: o.k & ~(1 << i), d: o.d === JB + i ? 0 : o.d, c: o.c === JB + i ? 0 : o.c }; };
    const blocked = (o, i) => (o.k || 0) >> i & 1;
    /* retire un affixe non fracturé au hasard */
    function removals(o, only, junkOnly) {
      const out = [];
      if (!junkOnly) for (let i = 0; i < nT; i++) if (o.m >> i & 1 && o.f !== i + 1 && (only == null || side[i] === only)) out.push([1, drop(o, i)]);
      for (const s of [0, 1]) {
        if (only != null && only !== s) continue;
        const code = JP + s, key = s ? 's' : 'p', n = o[key]; let plain = others(o, s);
        for (let i = 0; i < nT; i++) if ((o.k || 0) >> i & 1 && side[i] === s && o.f !== JB + i) out.push([1, unblock(o, i)]);
        if (o.f === code) plain--;
        if (o.d === code && plain > 0) { out.push([1, { ...o, [key]: n - 1, d: 0 }]); plain--; }
        if (o.c === code && plain > 0) { out.push([1, { ...o, [key]: n - 1, c: 0 }]); plain--; }
        if (plain > 0) out.push([plain, { ...o, [key]: n - 1 }]);
      }
      const t = out.reduce((a, b) => a + b[0], 0); if (!t) return null;
      return out.map(([w, x]) => [w / t, x]);
    }
    const chain = (list, fn) => { const out = []; for (const [p, x] of list) { if (x === RESTART) { out.push([p, x]); continue; } const y = fn(x); if (!y) return null; for (const [q, z] of y) out.push([p * q, z]); } return out; };
    const merge = list => { const ks = [], ps = []; for (const e of list) { const k = e[1] === RESTART ? RESTART : enc(e[1]); const at = ks.indexOf(k); if (at < 0) { ks.push(k); ps.push(e[0]); } else ps[at] += e[0]; } const out = []; for (let i = 0; i < ks.length; i++) if (ps[i] > 1e-12) out.push([ks[i], ps[i]]); return out; };

    // Omen of Catalysing Exaltation : seulement les types de Catalyst utiles à un affixe voulu
    const canCata = group === 'jewel' || group === 'jewellery' && cfg.cls !== 'Belts';
    const tagsOf = T.map(t => { const l = byGroup.get(t.s + t.f + t.g); return t.k === 'n' && l ? (l[0].tags || []).filter(x => CATALYST[x]) : []; });
    const cataName = tag => (group === 'jewel' ? 'Refined ' : '') + CATALYST[tag];
    const cataTags = canCata ? [...new Set(tagsOf.flat())] : [];
    const P0has = (o, tag) => T.every((t, i) => o.m >> i & 1 || !tagsOf[i].includes(tag));

    function actions(o) {
      const A = [];
      const add = (type, mats, list, extra) => {
        if (!list || off.has(type)) return;
        let cost = 0; for (const n in mats) { if (off.has('omen') && n.startsWith('Omen')) return; const v = price(n); if (v == null) return; cost += v * mats[n]; }
        A.push({ type, mats, cost, tr: merge(list), ...extra });
      };
      const nP = cnt(o.m, 0) + o.p, nS = cnt(o.m, 1) + o.s, tot = nP + nS;
      const SIN = 'Sinistral', DEX = 'Dextral';
      if (o.r === 0) {
        FLOORS.transmute.forEach((F, i) => { if (F <= ilvl) add('transmute', { [PRE[i] + 'Orb of Transmutation']: 1 }, slam({ ...o, r: 1 }, F, null, 1)); });
        let l = [[1, { ...o, r: 2 }]]; for (let k = 0; k < (max === 2 ? 4 : 4) && l; k++) l = merge2(chain(l, x => slam(x, 0)));
        add('alchemy', { 'Orb of Alchemy': 1 }, l);
        return A;
      }
      if (o.r === 1) {
        if (tot < 2) FLOORS.augment.forEach((F, i) => { if (F <= ilvl) add('augment', { [PRE[i] + 'Orb of Augmentation']: 1 }, slam(o, F, null, 1)); });
        FLOORS.regal.forEach((F, i) => {
          if (F > ilvl) return; const n = PRE[i] + 'Regal Orb', x = { ...o, r: 2 };
          add('regal', { [n]: 1 }, slam(x, F));
          add('regal', { [n]: 1, 'Omen of Sinistral Coronation': 1 }, slam(x, F, 0)); add('regal', { [n]: 1, 'Omen of Dextral Coronation': 1 }, slam(x, F, 1));
        });
        if (tot) add('annul', { 'Orb of Annulment': 1 }, removals(o));
        for (let i = 0; i < nT; i++) if (!(o.m >> i & 1) && !blocked(o, i)) for (const e of ess[i]) if (!e.rm) {
          const hit = { ...o, r: 2, m: o.m | 1 << i, c: i + 1 }, s = side[i];
          add('essence', { [e.name]: 1 }, e.p === 1 ? [[1, hit]] : [[e.p, hit], [1 - e.p, { ...o, r: 2, c: JP + s, [s ? 's' : 'p']: (s ? o.s : o.p) + 1 }]], { target: i });
        }
        return A;
      }
      // --- objet rare ---
      if (nP < max || nS < max) FLOORS.exalt.forEach((F, i) => {
        if (F > ilvl) return; const n = PRE[i] + 'Exalted Orb', G = 'Omen of Greater Exaltation';
        for (const [om, sd] of [[null, null], [SIN, 0], [DEX, 1]]) {
          if (sd != null && (sd ? nS : nP) >= max) continue;
          const mats = { [n]: 1 }; if (om) mats[`Omen of ${om} Exaltation`] = 1;
          const one = slam(o, F, sd); add('exalt', mats, one);
          for (const tag of cataTags) if (!(P0has(o, tag))) add('catalyse', { ...mats, 'Omen of Catalysing Exaltation': 1, [cataName(tag)]: CATA_Q }, slam(o, F, sd, null, tag), { tag });
          const room = sd == null ? 2 * max - tot : max - (sd ? nS : nP);
          if (one && room >= 2) add('exalt', { ...mats, [G]: 1 }, chain(one, x => slam(x, F, sd)));
        }
      });
      const rmAny = tot ? removals(o) : null;
      if (rmAny) {
        add('annul', { 'Orb of Annulment': 1 }, rmAny);
        for (const [om, sd] of [[SIN, 0], [DEX, 1]]) { const l = removals(o, sd); if (l) add('annul', { 'Orb of Annulment': 1, [`Omen of ${om} Annulment`]: 1 }, l); }
        const junk = o.p + o.s - (o.f >= JP ? 1 : 0);
        let wh = null; {
          const q = 1 - Math.pow(1 - Q(o.m, o.f), junk), jl = junk ? removals(o, null, true) : null;
          let lo = -1; for (let i = 0; i < nT; i++) if (o.m >> i & 1 && o.f !== i + 1 && (lo < 0 || lvT[i] < lvT[lo])) lo = i;
          wh = []; if (jl) for (const [p, x] of jl) wh.push([p * (lo < 0 ? 1 : q), x]);
          if (lo >= 0 && (!jl || q < 1)) wh.push([jl ? 1 - q : 1, drop(o, lo)]);
        }
        FLOORS.chaos.forEach((F, i) => {
          if (F > ilvl) return; const n = PRE[i] + 'Chaos Orb', re = l => l && chain(l, x => slam(x, F));
          add('chaos', { [n]: 1 }, re(rmAny));
          add('chaos', { [n]: 1, 'Omen of Whittling': 1 }, re(wh));
          for (const [om, sd] of [[SIN, 0], [DEX, 1]]) add('chaos', { [n]: 1, [`Omen of ${om} Erasure`]: 1 }, re(removals(o, sd)));
        });
        // Perfect / Corrupted Essence et Alloy (un seul affixe crafted par objet)
        if (!o.c) for (let i = 0; i < nT; i++) if (!(o.m >> i & 1)) for (const e of ess[i]) if (e.rm) {
          const s = side[i], fullSide = (s ? nS : nP) >= max, br = e.name === 'Essence of the Breach';
          if (br && o.f) continue;
          const put = x => blocked(x, i) ? [[1, x]] : [[1, { ...x, m: x.m | 1 << i, c: i + 1, f: br ? i + 1 : x.f }]];
          const go = sd => { const l = removals(o, sd); return l && chain(l, put); };
          add('pessence', { [e.name]: 1 }, go(fullSide ? s : null), { target: i });
          for (const [om, sd] of [[SIN, 0], [DEX, 1]]) if (!fullSide || sd === s) add('pessence', { [e.name]: 1, [`Omen of ${om} Crystallisation`]: 1 }, go(sd), { target: i });
        }
        if (o.d) { let x; if (o.d >= JB) x = unblock(o, o.d - JB); else if (o.d >= JP) { const k = o.d === JS ? 's' : 'p'; x = { ...o, [k]: o[k] - 1, d: 0 }; } else x = drop(o, o.d - 1); add('annul', { 'Orb of Annulment': 1, 'Omen of Light': 1 }, [[1, x]]); }
      }
      if (!o.f) {
        const fr = tot - (o.d ? 1 : 0);
        if (fr >= 4) {
          const l = []; for (let i = 0; i < nT; i++) if (o.m >> i & 1 && o.d !== i + 1) l.push([1 / fr, { ...o, f: i + 1 }]);
          const j = o.p + o.s - (o.d >= JP ? 1 : 0); if (j > 0) l.push([j / fr, RESTART]);
          if (o.m) add('fracture', { 'Fracturing Orb': 1 }, l);
        }
        // Forgemarks : on marque les parasites, on tente l'objet fini en une seule reforge
        const need = [0, 1].map(s => { let n = 0; for (let i = 0; i < nT; i++) if (goal.req >> i & 1 && !(o.m >> i & 1) && side[i] === s) n++; for (const g of goal.any) if (g.s === s) n += Math.max(0, g.n - pop(o.m & g.mask)); return n; });
        const dj = o.d >= JP ? jside(o.d) : -1, free = [o.p - (dj === 0 ? 1 : 0), o.s - (dj === 1 ? 1 : 0)];
        if (!isGoal(o.m) && need[0] <= free[0] && need[1] <= free[1]) FLOORS.forge.forEach((F, i) => {
          const n = FORGE[group][i] && (cfg.cls === 'Belts' ? FORGE.armour[i] : FORGE[group][i]); if (!n || F > ilvl || tooHigh(group, i, ilvl)) return;
          const marks = (need[0] ? free[0] : 0) + (need[1] ? free[1] : 0);
          let kept = o.k || 0; for (let i = 0; i < nT; i++) if (need[side[i]] && o.d !== JB + i) kept &= ~(1 << i);
          let l = [[1, { ...o, k: kept, p: need[0] ? o.p - free[0] : o.p, s: need[1] ? o.s - free[1] : o.s }]];
          for (const s of [0, 1]) if (need[s]) for (let k = 0; k < free[s] && l; k++) l = merge2(chain(l, x => slam(x, F, s)));
          if (!l) return; const win = l.filter(([, x]) => isGoal(x.m)), ok = win.reduce((a, [p]) => a + p, 0);
          if (ok > 0) add('forge', { [n]: marks }, [...win, [Math.max(0, 1 - ok), RESTART]], { marks });
        });
        if (blood.length && free[1] > 0) for (let i = 0; i < nT; i++) if (!(o.m >> i & 1) && T[i].k === 'b') {
          const b = T.findIndex((t, x) => blocked(o, x) && side[x] === 1 && o.d !== JB + x), from = b >= 0 ? unblock(o, b) : { ...o, s: o.s - 1 };
          const v = cfg.cls === 'Belts' ? 'Sevira' : { weapon: 'Komaki', armour: 'Eldra', jewellery: 'Rithva' }[group];
          const p = 1 / blood.length; add('blood', { [`Bloodvial of ${v}`]: 1 }, [[p, { ...from, m: o.m | 1 << i, f: i + 1 }], ...(p < 1 ? [[1 - p, RESTART]] : [])], { target: i });
        }
      }
      if (!o.d && !isGoal(o.m)) desecrate(o, add, nP, nS);
      return A;
    }
    function merge2(list) { if (!list) return null; const ks = [], out = []; for (const [p, x] of list) { const k = x === RESTART ? RESTART : enc(x), at = ks.indexOf(k); if (at >= 0) out[at][0] += p; else { ks.push(k); out.push([p, x]); } } return out; }

    /* Désécration : 3 options révélées. Comptage de joueurs sur 563 Rings : 1, 2 ou 3 affixes exclusifs
       dans 85, 14 et 1 % des cas, le reste vient du pool normal. Sans affixe exclusif possible de ce côté
       (préfixes d'armure, Sceptres, item level trop bas) : 3 options normales. */
    function reveal(o, s, F, lord, echo, altered) {
      const P = pool(F), L = remain(F, null, o.m, o.k || 0, s, others(o, s));
      const ex = altered ? oth[s] : des[s], nE = ex.length, mix = !nE ? [[1, 0]] : altered ? [[1, 1]] : EXCL.filter(e => e[1] <= nE);
      const mixW = mix.reduce((a, e) => a + e[0], 0), nL = lord ? ex.filter(m => m.lord === lord).length : 0; let left = 1; const out = [];
      // chance de voir un affixe exclusif donné parmi n ; un omen de seigneur garantit le premier
      const seeEx = (t, n) => { const m = ex.find(m => m.t === t.t); if (!m || !n) return 0; const f = cfg.rare || 1; if (!nL) return Math.min(1, n / nE) * f; const a = m.lord === lord ? 1 / nL : 0; return (a + (1 - a) * Math.min(1, (n - 1) / Math.max(1, nE - 1))) * f; };
      const order = [...T.keys()].filter(i => !(o.m >> i & 1) && !blocked(o, i) && side[i] === s).sort((a, b) => (T[a].k === 'n') - (T[b].k === 'n'));
      for (const i of order) {
        let p = 0;
        if (T[i].k === 'd' && !altered || T[i].k === 'o' && altered) { for (const [w, n] of mix) p += w / mixW * seeEx(T[i], n); }
        else if (T[i].k === 'n' && P.hit[i]) for (const [q, W, blk] of L) if (W > 0 && !(blk >> i & 1)) for (const [w, n] of mix) p += q * w / mixW * (1 - Math.pow(1 - Math.min(1, P.hit[i] / W), 3 - n));
        if (!p) continue; if (echo) p = 1 - (1 - p) * (1 - p);
        out.push([left * p, { ...o, m: o.m | 1 << i, d: i + 1 }]); left *= 1 - p;
      }
      if (left > 1e-9) out.push([left, { ...o, [s ? 's' : 'p']: (s ? o.s : o.p) + 1, d: JP + s }]);
      return out;
    }
    function desecrate(o, add, nP, nS) {
      const kinds = []; const b = BONE[group];
      if (group === 'jewel') kinds.push(['Preserved Cranium', 0]);
      else { if (ilvl <= 64) kinds.push([`Gnawed ${b}`, 0]); kinds.push([`Preserved ${b}`, 0]); if (ilvl >= 40) kinds.push([`Ancient ${b}`, 40]); if (group === 'jewellery') kinds.push(['Altered Collarbone', 0, 1]); }
      const lords = [null]; if (group === 'weapon' || group === 'jewellery') T.forEach((t, i) => { if (t.k === 'd' && t.lord && !(o.m >> i & 1) && !lords.includes(t.lord)) lords.push(t.lord); });
      for (const [bone, F, alt] of kinds) {
        if (alt && !T.some((t, i) => t.k === 'o' && !(o.m >> i & 1))) continue;
        for (const [om, sd] of [[null, null], ['Sinistral', 0], ['Dextral', 1]]) for (const lord of alt ? [null] : lords) for (const echo of [0, 1]) {
          const sides = sd != null ? [sd] : (nP < max || nS < max) ? [0, 1].filter(s => (s ? nS : nP) < max) : [0, 1];
          let l = [];
          for (const s of sides) {
            const start = (s ? nS : nP) < max ? [[1, o]] : removals(o, s); if (!start) { l = null; break; }
            for (const [p, x] of start) for (const [q, y] of reveal(x, s, F, lord, echo, alt)) l.push([p * q / sides.length, y]);
          }
          if (!l || lord && !sides.some(s => des[s].some(m => m.lord === lord))) continue;
          if (l.every(e => (e[1].m & ~o.m) === 0)) continue;
          const mats = { [bone]: 1 }; if (om) mats[`Omen of ${om} Necromancy`] = 1; if (lord) mats[LORD[lord]] = 1; if (echo) mats['Omen of Abyssal Echoes'] = 1;
          add('desecrate', mats, l);
        }
      }
    }
    return { T, full, goal, isGoal, side, enc, dec, actions, START, baseCost, max, cnt, pool, RESTART };
  }

  /* Résout le modèle. extra : états supplémentaires (l'objet réel du joueur). */
  function solve(cfg, extra) {
    const M = buildModel(cfg), RE = M.baseCost + (cfg.effort || 0);   // effort : pénalité par base, pour en user moins
    const ids = new Map(), keys = [], acts = [];
    const id = k => { let i = ids.get(k); if (i == null) { i = keys.length; ids.set(k, i); keys.push(k); } return i; };
    const roots = [M.enc(M.START), ...(extra || []).map(M.enc)]; roots.forEach(id);
    const LIMIT = cfg.limit || 60000, t0 = Date.now(); let truncated = false;
    for (let i = 0; i < keys.length; i++) {
      const o = M.dec(keys[i]);
      if (o.r === (cfg.magic ? 1 : 2) && M.isGoal(o.m))   // magic : on s'arrête à l'objet Magic voulu
        { acts.push(null); continue; }
      const A = M.actions(o);
      for (const a of A) { const n = a.tr.length; a.to = new Array(n); a.p = new Array(n); a.tr.forEach(([k, p], j) => { a.to[j] = k === M.RESTART ? -1 : (keys.length < LIMIT || ids.has(k)) ? id(k) : (truncated = true, -1); a.p[j] = p; }); delete a.tr; }
      acts.push(A);
    }
    const N = keys.length, C = new Float64Array(N), B = new Float64Array(N), pi = new Int32Array(N).fill(-1);
    // mise à plat des transitions : état → actions → issues
    let nA = 0, nE = 0; for (const A of acts) if (A) { nA += A.length; for (const a of A) nE += a.to.length; }
    const aS = new Int32Array(N + 1), eS = new Int32Array(nA + 1), eT = new Int32Array(nE), eP = new Float64Array(nE), aC = new Float64Array(nA), aR = new Float64Array(nA), aL = new Float64Array(nA);
    { let x = 0, e = 0; for (let i = 0; i < N; i++) { aS[i] = x; if (acts[i]) for (const a of acts[i]) { eS[x] = e; aC[x] = a.cost; let r = 0, l = 0; for (let j = 0; j < a.to.length; j++) { const t = a.to[j], p = a.p[j]; if (t < 0) r += p; else if (t === i) l += p; else { eT[e] = t; eP[e++] = p; } } aR[x] = r; aL[x++] = l; } } aS[N] = x; eS[x] = e; }
    // politique initiale : recommencer coûte très cher, on privilégie donc les suites qui aboutissent
    const X0 = 1e7, V = new Float64Array(N); let x = X0, bestA = -1;
    for (let i = 0; i < N; i++) V[i] = acts[i] ? X0 : 0;
    const best = (i, R) => { let b = R; bestA = -1; for (let a = aS[i], z = aS[i + 1]; a < z; a++) { const f = 1 - aL[a]; if (f < 1e-12) continue; const lim = b * f; let v = aC[a] + aR[a] * R; for (let e = eS[a], y = eS[a + 1]; e < y && v < lim; e++) v += eP[e] * V[eT[e]]; if (v < lim - 1e-12) { b = v / f; bestA = a; } } return b; };
    for (let it = 0; it < 25; it++) { let d = 0; for (let i = N - 1; i >= 0; i--) if (acts[i]) { const b = best(i, X0 + RE); d = Math.max(d, V[i] - b); V[i] = b; pi[i] = bestA; } if (d < 1) break; }
    if (V[0] >= X0 * 0.9999999 && pi[0] < 0) return { ok: false, M, N };
    function evaluate(maxSweep, tol, only) {
      // only : états atteints par la politique ; les autres gardent leur dernière valeur
      for (let sw = 0; sw < maxSweep; sw++) {
        let d = 0;
        for (let i = N - 1; i >= 0; i--) {
          if (!acts[i] || only && !only[i]) continue; const a = pi[i]; let c, b;
          if (a < 0) { c = RE; b = 1; } else { b = aR[a]; c = aC[a] + b * RE; for (let e = eS[a], y = eS[a + 1]; e < y; e++) { const t = eT[e], p = eP[e]; c += p * C[t]; b += p * B[t]; } const f = 1 - aL[a]; c /= f; b /= f; }
          const dc = Math.abs(c - C[i]) / (1e-6 + c), db = Math.abs(b - B[i]); if (dc > d) d = dc; if (db > d) d = db; C[i] = c; B[i] = b;
        }
        if (d < tol) break;
      }
    }
    const reached = () => { const r = new Uint8Array(N), q = []; const go = i => { if (!r[i]) { r[i] = 1; q.push(i); } }; roots.forEach(k => go(ids.get(k))); while (q.length) { const i = q.pop(), a = pi[i]; if (acts[i] && a >= 0) for (let e = eS[a]; e < eS[a + 1]; e++) go(eT[e]); } return r; };
    let prev = Infinity, rounds = 0, tol = 1e-7;
    for (; rounds < 40; rounds++) {
      if (rounds) evaluate(400, tol, reached()); evaluate(rounds ? 6 : 600, tol);
      const s = 1 - B[0]; if (!(s > 1e-14)) { if (rounds === 0) return { ok: false, M, N }; break; }
      x = C[0] / s; tol = Math.max(1e-9, Math.min(1e-6, 1e-3 * s));
      for (let i = 0; i < N; i++) V[i] = acts[i] ? C[i] + B[i] * x : 0;
      let ch = 0;
      for (let k = 0; k < 2; k++) for (let i = N - 1; i >= 0; i--) if (acts[i]) { const b = best(i, x + RE); if (b < V[i] - 1e-6 * (1e-3 + V[i])) { V[i] = b; if (bestA !== pi[i]) { pi[i] = bestA; ch++; } } }
      if (!ch || Math.abs(prev - x) < 1e-4 * x) break; prev = x;
    }
    evaluate(1500, 1e-10);
    if (cfg.effort) for (let i = 0; i < N; i++) C[i] -= B[i] * cfg.effort;   // coûts rendus au prix réel
    x = C[0] / (1 - B[0]); for (let i = 0; i < N; i++) { V[i] = acts[i] ? C[i] + B[i] * x : 0; if (pi[i] >= 0) pi[i] -= aS[i]; }
    return { ok: true, M, N, ids, keys, acts, pi, V, B, C, x, truncated, perTry: 1 - B[0], rounds };
  }

  /* Quantités moyennes consommées à partir d'un état (reprises de base comprises pour l'état initial). */
  /* Même objectif, mais en finissant vraiment l'objet de départ : le perdre compte comme mille bases, sinon le calcul
     le détruirait exprès pour repartir de zéro. Les coûts rendus sont les vrais, sans cette pénalité.
     Ne sert que si recommencer coûte moins cher : le joueur voit alors le vrai coût de son objet.
     Une base blanche n'est rachetée que si l'objet est perdu ; elle suit ensuite la recette normale S. */
  function hold(S, start) {
    const lose = 1e3 * (S.x + S.M.baseCost), R = S.x + S.M.baseCost + lose, BIG = 1e9 + 1e3 * R, L = [start], at = new Map([[start, 0]]);
    for (let k = 0; k < L.length; k++) if (S.acts[L[k]]) for (const a of S.acts[L[k]]) for (const t of a.to) if (t >= 0 && !at.has(t)) { at.set(t, L.length); L.push(t); }
    const n = L.length, back = Array.from({ length: n }, () => []), live = new Uint8Array(n), todo = [];
    const A = L.map((i, k) => S.acts[i] && S.acts[i].map(a => { let loop = 0, lost = 0; const to = [], p = []; a.to.forEach((t, j) => { if (t < 0) lost += a.p[j]; else if (t === i) loop += a.p[j]; else { const q = at.get(t); to.push(q); p.push(a.p[j]); back[q].push(k); } }); return { to, p, lost, cost: a.cost, f: 1 - loop }; }));
    // états d'où l'objectif reste possible ; depuis les autres, il faut racheter une base
    A.forEach((a, k) => { if (!a) { live[k] = 1; todo.push(k); } }); while (todo.length) for (const k of back[todo.pop()]) if (!live[k]) { live[k] = 1; todo.push(k); }
    const V = new Float64Array(n), C = new Float64Array(n), B = new Float64Array(n), pi = new Int32Array(n).fill(-1);
    for (let k = 0; k < n; k++) if (A[k]) { V[k] = live[k] ? BIG : R; if (!live[k]) { C[k] = S.M.baseCost; B[k] = 1; } }
    const improve = eps => { let ch = 0; for (let k = n - 1; k >= 0; k--) if (A[k] && live[k]) { let b = V[k] - eps * (1e-3 + V[k]), bi = -1; A[k].forEach((a, j) => { if (a.f < 1e-12) return; const lim = b * a.f; let v = a.cost + a.lost * R; for (let e = 0; e < a.to.length && v < lim; e++) v += a.p[e] * V[a.to[e]]; if (v < lim) { b = v / a.f; bi = j; } }); if (bi >= 0) { V[k] = b; if (bi !== pi[k]) { pi[k] = bi; ch++; } } } return ch; };
    for (let s = 0; s < 200 && (s < 25 || pi.some((a, k) => a < 0 && A[k] && live[k])); s++) improve(1e-12);
    const evaluate = tol => { for (let s = 0; s < 3000; s++) { let d = 0; for (let k = n - 1; k >= 0; k--) { if (!A[k] || pi[k] < 0) continue; const a = A[k][pi[k]]; let b = a.lost, c = a.cost + b * S.M.baseCost; for (let e = 0; e < a.to.length; e++) { c += a.p[e] * C[a.to[e]]; b += a.p[e] * B[a.to[e]]; } c /= a.f; b /= a.f; d = Math.max(d, Math.abs(c - C[k]) / (1e-6 + c), Math.abs(b - B[k])); C[k] = c; B[k] = b; } if (d < tol) break; } for (let k = 0; k < n; k++) if (A[k] && pi[k] >= 0) V[k] = C[k] + B[k] * (S.x + lose); };
    for (let r = 0; r < 40; r++) { evaluate(1e-8); if (!improve(1e-6)) break; }
    evaluate(1e-10);
    const H = { ...S, V: S.V.slice(), B: S.B.slice(), C: S.C.slice(), pi: S.pi.slice() };
    L.forEach((i, k) => { if (A[k]) { H.V[i] = C[k] + B[k] * S.x; H.B[i] = B[k]; H.C[i] = C[k]; H.pi[i] = pi[k]; } });
    return H;
  }
  function consumption(S, startId) {
    const n = new Float64Array(S.N), cur = new Float64Array(S.N); let active = [startId]; cur[startId] = 1; let bases = 0;
    for (let it = 0; it < 4000 && active.length; it++) {
      const next = new Set(), add = new Map(); let mass = 0;
      for (const i of active) { const w = cur[i]; cur[i] = 0; if (w < 1e-9 || !S.acts[i]) continue; n[i] += w; mass += w; const a = S.pi[i]; if (a < 0) { bases += w; continue; } const q = S.acts[i][a]; for (let j = 0; j < q.to.length; j++) { const t = q.to[j]; if (t < 0) bases += w * q.p[j]; else { add.set(t, (add.get(t) || 0) + w * q.p[j]); next.add(t); } } }
      for (const [t, w] of add) cur[t] += w; active = [...next]; if (mass < 1e-7) break;
    }
    const mats = {}; for (let i = 0; i < S.N; i++) if (n[i] && S.acts[i] && S.pi[i] >= 0) { const q = S.acts[i][S.pi[i]]; for (const k in q.mats) mats[k] = (mats[k] || 0) + n[i] * q.mats[k]; }
    return { mats, bases, n };
  }

  /* Décrit l'action optimale d'un état : chances, réussites, échecs. */
  function describe(S, i, force) {
    const o = S.M.dec(S.keys[i]); if (!S.acts[i]) return { done: true, state: o };
    const a = S.pi[i], v = S.V[i];
    if (a < 0 && !force) {
      // meilleure tentative malgré tout, pour informer le joueur
      let b = Infinity, bi = -1; S.acts[i].forEach((q, k) => { let w = q.cost; for (let j = 0; j < q.to.length; j++) w += q.p[j] * (q.to[j] < 0 ? S.x + S.M.baseCost : S.V[q.to[j]]); if (w < b) { b = w; bi = k; } });
      return { restart: true, state: o, value: v, save: 1 - S.B[i], forced: bi < 0 ? null : describe(S, i, bi + 1) };
    }
    const q = S.acts[i][force ? force - 1 : a], outs = [];
    for (let j = 0; j < q.to.length; j++) {
      const t = q.to[j], p = q.p[j];
      if (t < 0) { outs.push({ p, restart: true, v: S.x + S.M.baseCost }); continue; }
      const n = S.M.dec(S.keys[t]);
      outs.push({ p, id: t, state: n, v: S.V[t], gain: n.m & ~o.m, lost: o.m & ~n.m, junk: n.p + n.s - o.p - o.s, done: !S.acts[t], restart: !!S.acts[t] && S.pi[t] < 0, fract: n.f && !o.f });
    }
    const hits = outs.filter(e => e.gain || e.fract), pGain = hits.reduce((s, e) => s + e.p, 0);
    return { state: o, type: q.type, mats: q.mats, cost: q.cost, marks: q.marks, outs, pGain, value: v, save: 1 - S.B[i], pLost: outs.filter(e => e.lost).reduce((s, e) => s + e.p, 0) };
  }
  /* Recette lisible : on suit la branche favorable la plus utile. */
  function recipe(S, startId) {
    const steps = [], seen = new Set(); let i = startId; steps.end = null;
    while (steps.length < 18) {
      const d = describe(S, i); if (d.done || seen.has(i)) break; seen.add(i);
      if (d.restart) { steps.push(d); break; }
      const good = d.outs.filter(e => !e.restart && e.v < d.value - 1e-12 && !seen.has(e.id));
      const pick = (good.length ? good : d.outs.filter(e => !e.restart && !seen.has(e.id))).sort((a, b) => b.p * (d.value - b.v) - a.p * (d.value - a.v))[0];
      if (!pick) { steps.push(d); break; }
      d.pick = pick; d.pOk = d.outs.filter(e => !e.restart && e.v <= d.value - 1e-12).reduce((s, e) => s + e.p, 0) || pick.p;
      const bad = d.outs.filter(e => e !== pick && (e.restart || e.v > d.value - 1e-12)).sort((a, b) => b.p - a.p);
      d.fail = bad.slice(0, 3).map(e => ({ p: e.p, restart: e.restart, lost: e.lost, next: e.restart ? null : (({ type, mats, restart }) => ({ type, mats, restart }))(describe(S, e.id)) }));
      steps.push(d); i = pick.id;
    }
    return steps;
  }
  /* Répartition du coût total : on rejoue la politique un grand nombre de fois.
     base : prix réel d'une base (peut différer de celui utilisé pour choisir la politique).
     Quand la réussite est trop rare pour être tirée au sort, le nombre d'essais suit une loi
     géométrique et le coût restant est tiré dans une loi exponentielle de même moyenne. */
  function risk(S, startId = 0, base = S.M.baseCost, budgetMs = 700, H = S) {   // H : recette suivie depuis l'objet de départ, si elle diffère (hold)
    let seed = 12345; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const REi = S.M.baseCost, x = (S.C[0] - S.B[0] * REi + S.B[0] * base) / (1 - S.B[0]);
    const tail = 1 - S.B[0] < 1 / 400, t0 = Date.now(), out = [];
    const one = (id, P = S) => { let c = 0; for (let g = 0; g < 20000; g++) { if (!S.acts[id]) return [c, true]; const a = P.pi[id]; if (a < 0) return [c, false]; const q = S.acts[id][a]; c += q.cost; let r = rnd(), j = 0; while (j < q.p.length - 1 && (r -= q.p[j]) > 0) j++; id = q.to[j]; if (id < 0) return [c, false]; } return [c, false]; };
    while (out.length < 6000 && (out.length < 200 || Date.now() - t0 < budgetMs)) {
      let [c, ok] = one(startId, H);
      while (!ok) { c += base; if (tail) { c -= Math.log(1 - rnd()) * x; break; } const [d, k] = one(0); c += d; ok = k; }
      out.push(c);
    }
    out.sort((a, b) => a - b); const q = []; for (let i = 0; i <= 200; i++) q.push(out[Math.min(out.length - 1, Math.floor(i / 200 * out.length))]);
    return { q, runs: out.length, mean: out.reduce((a, b) => a + b, 0) / out.length, x };
  }
  /* Probabilité que le coût reste sous une somme. */
  const within = (q, v) => { if (v < q[0]) return 0; let a = 0, b = q.length - 1; if (v >= q[b]) return 1; while (b - a > 1) { const m = a + b >> 1; if (q[m] <= v) a = m; else b = m; } return (a + (v - q[a]) / Math.max(q[b] - q[a], 1e-12)) / (q.length - 1); };
  /* Place de la désécration dans la recette : combien de fois par objet fini, et dans quel cas le plus souvent. */
  /* Usage de la désécration dans une recette. stepId : étape numérotée qui désacralise, s'il y en a une ;
     sinon on détaille le cas le plus fréquent (plan B). */
  function desecration(S, use, stepId = -1) {
    const mult = 1 / Math.max(S.perTry, 1e-15); let times = 0, top = -1, w = 0;
    for (let i = 0; i < S.N; i++) if (use.n[i] && S.acts[i] && S.pi[i] >= 0 && S.acts[i][S.pi[i]].type === 'desecrate') { times += use.n[i] * mult; if (use.n[i] > w) { w = use.n[i]; top = i; } }
    const id = stepId >= 0 ? stepId : top;
    return { times, top: id < 0 ? null : describe(S, id), res: id < 0 ? null : results(S, id), light: (use.mats['Omen of Light'] || 0) * mult };
  }
  /* Quatre issues qui ne se recoupent pas : objet fini, progrès, raté sans perte, bon affixe perdu.
     next : la suite la plus fréquente après chaque issue. */
  function results(S, id) {
    const R = {};
    for (const o of describe(S, id).outs) {
      const k = o.done ? 'done' : o.lost || !o.state ? 'lost' : o.gain ? 'gain' : 'miss', r = R[k] ||= { p: 0, by: {} }; r.p += o.p;
      const n = o.done ? null : o.restart ? { restart: true } : describe(S, o.id), key = !n ? '' : n.restart ? 'x' : JSON.stringify(n.mats); (r.by[key] ||= { p: 0, next: n && (n.restart ? { restart: true } : { type: n.type, mats: n.mats }) }).p += o.p;
    }
    for (const r of Object.values(R)) { r.next = Object.values(r.by).sort((a, b) => b.p - a.p)[0].next; delete r.by; }
    return R;
  }
  root.PoeEngine = { desecration, risk, within, CATALYST, CATA_Q, MAXT, JP, JS, JB, tuneWeights, groupMods, essencesFor, solve, describe, recipe, hold, consumption, nums, pop, FORGE };
})(typeof self !== 'undefined' ? self : globalThis);
