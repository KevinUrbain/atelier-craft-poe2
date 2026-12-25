/* Calculs hors du fil d'affichage. */
if (typeof importScripts === 'function') importScripts('engine.js');
(function (root) {
  const cache = new Map();
  function get(cfg, extra) {
    const key = JSON.stringify([cfg.cls, !!cfg.magic, cfg.ilvl, cfg.baseCost, cfg.effort, cfg.hitMul, cfg.rare, cfg.goal, cfg.disabled, cfg.priceKey, cfg.targets.map(t => [t.k, t.s, t.f, t.g, t.t, t.minLevel])]);
    let S = cache.get(key); const more = extra || [];
    if (!S || S.ok && more.some(e => !S.ids.has(S.M.enc(e)))) {
      S = PoeEngine.solve(cfg, more); cache.delete(key); cache.set(key, S); if (cache.size > 5) cache.delete(cache.keys().next().value);
    }
    return S;
  }
  const strip = d => { if (d && d.outs) d.outs = d.outs.slice().sort((a, b) => b.p - a.p); return d; };
  const bases = S => 1 / Math.max(S.perTry, 1e-15);
  const row = (id, S, extra) => ({ id, x: S.x, bases: bases(S), q: PoeEngine.risk(S, 0, S.M.baseCost, 250).q, ...extra });
  const JOBS = {
    cost: (m, S) => ({ ok: true, x: S.x }),
    solve: (m, S) => { const { n, ...use } = PoeEngine.consumption(S, 0), steps = PoeEngine.recipe(S, 0).map(strip), ds = steps.find(d => d.type === 'desecrate'); return { ok: true, x: S.x, perTry: S.perTry, N: S.N, steps, use, des: PoeEngine.desecration(S, { ...use, n }, ds ? S.ids.get(S.M.enc(ds.state)) : -1), q: PoeEngine.risk(S, 0).q }; },
    advise: (m, S) => { const id = S.ids.get(S.M.enc(m.state)); return { ok: true, x: S.x, d: strip(PoeEngine.describe(S, id)), q: PoeEngine.risk(S, id, S.M.baseCost, 200).q }; },
    /* Trois façons de faire : la moins chère, celle qui use le moins de bases, celle sans omen ni mécanique avancée. */
    compare: (m, S) => {
      const out = [row('best', S, { off: [], effort: 0 })];
      const effort = 4 * S.x / bases(S), few = get({ ...m.cfg, effort });
      if (few.ok && bases(few) < bases(S) * .8) out.push(row('few', few, { off: [], effort }));
      const off = ['omen', 'desecrate', 'forge', 'blood', 'fracture', 'catalyse'], simple = get({ ...m.cfg, disabled: [...m.cfg.disabled, ...off] });
      if (simple.ok) out.push(row('simple', simple, { off, effort: 0 }));
      return { ok: true, rows: out };
    },
    /* Prix maximal d'une base déjà commencée : ce qu'elle fait économiser par rapport à une base blanche. */
    starts: (m, S) => ({ ok: true, list: m.states.map((s, i) => ({ i, worth: S.x + S.M.baseCost - S.V[S.ids.get(S.M.enc(s))] })) }),
    /* Coût si l'affixe exclusif visé sort cinq fois moins souvent que la moyenne. */
    rare: (m, S) => { const r = get({ ...m.cfg, rare: .2 }); return { ok: r.ok, x: r.x }; },
    /* Effet d'une erreur sur les poids estimés. */
    sens: (m, S) => { const l = [1 / 1.5, 1.5].map(hitMul => get({ ...m.cfg, hitMul })).filter(s => s.ok).map(s => s.x); return { ok: l.length === 2, lo: Math.min(S.x, ...l), hi: Math.max(S.x, ...l) }; }
  };
  root.PoeJob = function (m) {
    // coût moyen de plusieurs bases Magic, sans passer par la mémoire des recettes
    if (m.type === 'magic') return { ok: true, list: m.lists.map(targets => { const S = PoeEngine.solve({ ...m.cfg, targets }); return S.ok ? S.x + m.cfg.baseCost : null; }) };
    const S = get(m.cfg, m.states || (m.state ? [m.state] : [])); if (!S.ok) return { ok: false };
    return JOBS[m.type](m, S);
  };
  if (typeof importScripts === 'function') root.onmessage = e => { let r; try { r = PoeJob(e.data); } catch (x) { r = { ok: false, error: String(x && x.message || x) }; } root.postMessage({ id: e.data.id, r }); };
})(typeof self !== 'undefined' ? self : globalThis);
