/* Conseils de la page Craft : importance des affixes présents, affixes idéaux à viser, paliers et état du moteur.
   Le barème vient de demand.js (jugement éditorial, pas une statistique de ventes). */
(function (root) {
  'use strict';
  const E = root.PoeEngine, D = root.PoeDemand, M = root.PoeMagic, LOW = 2;   // un affixe utile est au plus deux tiers sous le meilleur accessible
  const KEEP = { top: 1, ok: 1 }, OFF = ['forge', 'blood'];   // Forgemarks et Bloodvials : plusieurs affixes changent d'un coup, hors de ce parcours
  const top = (g, ilvl) => M.topTier(g, ilvl);
  /* items : [{ g, tier, s, own }], g absent si l'affixe n'est pas reconnu. own : choix du joueur ('ok' ou 'no'). */
  function rate(x, prof, ilvl) {
    if (x.own) return x.own; if (!x.g) return 'no';
    const d = D.demand(x.g), inP = prof && [...prof.p, ...prof.s].some(g => g.id === x.g.id), late = x.tier - Math.max(0, top(x.g, ilvl));
    if (!inP && d < M_STRONG) return 'no'; if (late > LOW) return 'low'; return d >= .75 || inP && d >= .6 ? 'top' : 'ok';
  }
  const M_STRONG = .55;
  /* Style d'objet qui colle le mieux aux affixes déjà présents. */
  function style(items, profils) {
    const w = p => items.reduce((a, x) => a + (x.g && [...p.p, ...p.s].some(g => g.id === x.g.id) ? D.demand(x.g) : 0), 0);
    return profils.map((p, i) => [w(p), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1])[0]?.[1] ?? 0;
  }
  /* Affixes idéaux d'un côté : ceux du style, puis les plus recherchés. skip : affixes écartés par le joueur. */
  function ideals(s, kept, prof, groups, ilvl, skip, n) {
    const fam = new Set(kept.map(k => k.g.f)), out = [];
    for (const g of [...(prof ? prof[s] : []), ...M.best(groups, ilvl, s, 12)]) if (out.length < n && top(g, ilvl) >= 0 && !skip.includes(g.id) && !fam.has(g.f)) { fam.add(g.f); const a = top(g, ilvl); out.push({ g, tier: Math.min(a + LOW, g.tiers.length - 1) }); }
    return out;
  }
  /* Objectif du moteur : p préfixes et s suffixes utiles, au choix parmi les affixes gardés et les affixes idéaux.
     La liste ne change pas quand un affixe idéal est obtenu : le calcul déjà fait ressert à l'étape suivante. */
  function goal(kept, ideal, p, s, ilvl) {
    const list = [], any = [];
    for (const c of ['p', 's']) {
      const l = [...kept.filter(k => k.g.s === c).map(k => ({ g: k.g, tier: Math.max(k.tier, Math.min(Math.max(0, top(k.g, ilvl)) + LOW, k.g.tiers.length - 1)) })), ...ideal[c]].sort((a, b) => a.g.id < b.g.id ? -1 : 1), n = c === 'p' ? p : s;
      if (l.length < n) return null; if (!n) continue; let mask = 0; for (const x of l) { mask |= 1 << list.length; list.push(x); } any.push({ s: c === 'p' ? 0 : 1, n, mask });
    }
    return list.length > E.MAXT ? null : { list, goal: { req: 0, any } };
  }
  /* Paliers restants : nombre total d'affixes utiles, avec les répartitions préfixes / suffixes les plus équilibrées. */
  function levels(kp, ks, max) {
    const out = [], from = Math.max(kp + ks + 1, max === 2 ? 2 : 3);
    for (let n = from; n <= 2 * max; n++) { const l = []; for (let p = Math.max(kp, n - max); p <= Math.min(max, n - ks); p++) l.push([p, n - p]); const d = Math.min(...l.map(x => Math.abs(x[0] - x[1]))); out.push({ n, l: l.filter(x => Math.abs(x[0] - x[1]) === d) }); }
    return out;
  }
  /* Description de l'objet réel pour le moteur. mods : [{ g, tier, s, f, fr, de, cr }]. */
  function state(r, mods, list) {
    const st = { r, m: 0, k: 0, p: 0, s: 0, f: 0, d: 0, c: 0 };
    for (const x of mods) {
      const i = x.g ? list.findIndex(t => t.g.id === x.g.id && x.tier <= t.tier) : -1; let code;
      if (i >= 0) { st.m |= 1 << i; code = i + 1; }
      else { st[x.s]++; const b = x.g ? list.findIndex(t => t.g.f === x.g.f && t.g.s === x.s) : -1; if (b >= 0 && !(st.k >> b & 1)) { st.k |= 1 << b; code = E.JB + b; } else code = x.s === 'p' ? E.JP : E.JS; }
      if (x.fr) st.f = code; if (x.de) st.d = code; if (x.cr) st.c = code;
    }
    return st;
  }
  root.PoeAdvice = { rate, style, ideals, goal, levels, state, KEEP, OFF, LOW };
})(typeof self !== 'undefined' ? self : globalThis);
