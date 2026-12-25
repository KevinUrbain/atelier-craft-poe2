/* Bases Magic : affixes les plus recherchés, objet Rare raisonnable à viser et force d'une base trouvée. */
(function (root) {
  'use strict';
  const E = root.PoeEngine, D = root.PoeDemand;
  // refaire la même base Magic : seulement Transmutation, Augmentation et Annulment
  const OFF = ['regal', 'alchemy', 'essence'];
  const STRONG = .55, LOWEST = 2;   // affixe qui mérite un craft : assez recherché, T3 ou mieux
  const reach = (g, ilvl) => g.tiers.filter(t => t.l <= ilvl);
  const topTier = (g, ilvl) => g.tiers.findIndex(t => t.l <= ilvl);
  const target = (g, tier) => { const a = g.tiers[tier]; return { k: g.k, s: g.s, f: g.f, g: g.g, lord: g.lord, t: a.t, minLevel: a.l, low: E.nums(a.t)[0] ?? 0 }; };
  const normal = (groups, ilvl, side) => groups.filter(g => g.k === 'n' && (!side || g.s === side) && topTier(g, ilvl) >= 0).sort((a, b) => D.demand(b) - D.demand(a) || (reach(a, ilvl)[0].w || 1) - (reach(b, ilvl)[0].w || 1));
  const best = (groups, ilvl, side, n) => normal(groups, ilvl, side).filter(g => D.demand(g) >= STRONG).slice(0, n);
  /* Meilleurs couples préfixe + suffixe ; ceux qui servent au même style de jeu passent devant. */
  function pairs(p, s, profils, n) {
    const both = (a, b) => profils.some(x => x.p.includes(a) && x.s.includes(b));
    return p.flatMap((a, i) => s.map((b, j) => [i, j, D.demand(a) * D.demand(b) * (both(a, b) ? 1.2 : 1)])).sort((a, b) => b[2] - a[2] || a[0] + a[1] - b[0] - b[1]).slice(0, n).map(x => x.slice(0, 2));
  }
  const isStrong = (g, tier) => D.demand(g) >= STRONG && tier <= LOWEST;
  /* Objet Rare à viser avec ces affixes : on les garde, puis on complète avec des affixes du même profil, au T3 ou mieux. */
  function plan(kept, groups, profils, ilvl, jewel) {
    const ids = kept.map(k => k.g.id), hits = p => [...p.p, ...p.s].filter(g => ids.includes(g.id)).length;
    const prof = [...profils].sort((a, b) => hits(b) - hits(a))[0], out = kept.map(k => ({ g: k.g, tier: k.tier, role: 'req' })), any = {};
    for (const s of ['p', 's']) {
      const have = kept.filter(k => k.g.s === s).length, both = kept.length === 2, n = jewel ? (both ? (s === 's' ? 1 : 0) : 1 - have) : 2 - have, fam = new Set(kept.map(k => k.g.f)); any[s] = n; if (!n) continue;
      const pool = [...(prof ? prof[s] : []), ...best(groups, ilvl, s, 6)].filter(g => topTier(g, ilvl) >= 0 && !fam.has(g.f) && fam.add(g.f)).slice(0, Math.max(n, 2));   // deux choix par côté : réponse en quelques secondes
      for (const g of pool) { const a = topTier(g, ilvl); out.push({ g, tier: Math.min(a + 2, g.tiers.length - 1), role: 'any' }); }
      any[s] = Math.min(n, pool.length);
    }
    const mask = s => out.reduce((m, t, i) => t.role === 'any' && t.g.s === s ? m | 1 << i : m, 0);
    return { list: out, any, profile: prof, goal: { req: out.reduce((m, t, i) => t.role === 'req' ? m | 1 << i : m, 0), any: ['p', 's'].filter(s => any[s]).map(s => ({ s: s === 'p' ? 0 : 1, n: any[s], mask: mask(s) })) } };
  }
  root.PoeMagic = { OFF, reach, topTier, target, normal, best, pairs, plan, isStrong };
})(typeof self !== 'undefined' ? self : globalThis);
