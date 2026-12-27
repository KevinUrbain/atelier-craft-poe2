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
  /* Point de départ : base blanche (état 0), ou objet réel du joueur (m.start). Pour un objet, le coût moyen comprend
     les bases blanches rachetées si l'objet est perdu ; pour une base blanche, la première base est comptée par la page. */
  const at = (S, m) => m.start ? S.ids.get(S.M.enc(m.start)) : 0;
  /* Recette suivie depuis l'état i. Si recommencer coûte moins cher, on garde quand même l'objet : la page montre les deux coûts. */
  const held = (S, i) => { if (!i || !S.acts[i] || S.pi[i] >= 0) return S; const h = S.held ||= new Map(); if (!h.has(i)) { if (h.size > 8) h.clear(); h.set(i, PoeEngine.hold(S, i)); } return h.get(i); };
  const cost = (S, i) => i ? held(S, i).V[i] : S.x;
  const row = (id, S, i, extra) => ({ id, x: cost(S, i), bases: i ? held(S, i).B[i] * bases(S) : bases(S), q: PoeEngine.risk(S, i, S.M.baseCost, 250, held(S, i)).q, ...extra });
  /* Quantités par base blanche utilisée, comme consumption : la page les multiplie par 1 / perTry. */
  function usage(S, i) {
    const a = PoeEngine.consumption(S, 0); if (!i) return a; const H = held(S, i), b = PoeEngine.consumption(H, i), t = S.perTry, B = H.B[i], mats = {};
    for (const k of new Set([...Object.keys(a.mats), ...Object.keys(b.mats)])) mats[k] = (b.mats[k] || 0) * t + (a.mats[k] || 0) * B;
    return { mats, bases: B, n: b.n.map((v, k) => v * t + a.n[k] * B) };
  }
  /* La moins chère, puis au plus deux autres qui apportent quelque chose : sans omen, plus de chances au prochain tirage, autre méthode. */
  function pick(l) {
    if (!l.length) return []; const b = l[0], out = [{ ...b, why: 'best' }], ok = l.filter(a => a.x <= b.x * 2 + .01), key = a => JSON.stringify(a.mats), plain = a => !Object.keys(a.mats).some(n => /^Omen/.test(n)) && !['desecrate', 'fracture'].includes(a.type);
    const add = (a, why) => { if (a && out.length < 3 && !out.some(x => key(x) === key(a))) out.push({ ...a, why }); };
    if (!plain(b)) add(ok.find(plain), 'plain');
    add([...ok].sort((x, y) => y.gain - x.gain || x.x - y.x).find(a => a.gain > b.gain * 1.25), 'chance');
    add(ok.find(a => a.type !== b.type && a.gain > 0 && !out.some(x => x.type === a.type)), 'other'); return out;
  }
  const JOBS = {
    cost: (m, S) => ({ ok: true, x: S.x }),
    solve: (m, S) => {
      // again : repartir d'une base blanche coûterait moins cher (blank) que de finir l'objet (v)
      const i = at(S, m), H = held(S, i), done = !S.acts[i], blank = S.x + S.M.baseCost, from = i ? { v: H.V[i], save: 1 - H.B[i], bases: H.B[i] * bases(S), worth: blank - H.V[i], blank, done, again: H !== S, stuck: !done && H.pi[i] < 0 } : null;
      const { n, ...use } = usage(S, i), steps = PoeEngine.recipe(H, i).map(strip), ds = steps.find(d => d.type === 'desecrate'); return { ok: true, x: S.x, from, perTry: S.perTry, N: S.N, steps, use, des: PoeEngine.desecration(H, { ...use, n }, ds ? S.ids.get(S.M.enc(ds.state)) : -1), q: PoeEngine.risk(S, i, S.M.baseCost, 700, H).q };
    },
    /* hold : le joueur a choisi de garder son objet, la suite proposée ne l'abandonne donc pas. */
    advise: (m, S) => { const id = S.ids.get(S.M.enc(m.state)), H = m.hold ? held(S, id) : S; return { ok: true, x: S.x, cheaper: H !== S, d: strip(PoeEngine.describe(H, id)), q: PoeEngine.risk(S, id, S.M.baseCost, 200, H).q }; },
    /* Solutions possibles sur l'objet, dans son état actuel. x : coût moyen pour finir en commençant par cette action.
       Si un tirage échoue, la suite la moins chère peut être d'abandonner l'objet : c'est compris dans le coût.
       cheaper : repartir tout de suite d'une base blanche coûte moins cher. */
    options: (m, S) => {
      const i = S.ids.get(S.M.enc(m.state)), R = S.x + S.M.baseCost, o = S.M.dec(S.keys[i]); if (!S.acts[i]) return { ok: true, done: true, blank: R };
      const list = S.acts[i].map(a => {
        let v = a.cost, loop = 0, gain = 0, lost = 0, save = 0; a.to.forEach((t, j) => { const p = a.p[j]; if (t < 0) { v += p * R; return; } if (t === i) { loop += p; return; } v += p * S.V[t]; save += p * (1 - (S.acts[t] ? S.B[t] : 0)); const n = S.M.dec(S.keys[t]); if (n.m & ~o.m || n.f && !o.f && n.f < 9) gain += p; if (o.m & ~n.m) lost += p; });
        const f = 1 - loop; return f < 1e-9 ? null : { type: a.type, mats: a.mats, cost: a.cost, x: v / f, gain, lost, save: save / f };
      }).filter(Boolean).sort((a, b) => a.x - b.x);
      return { ok: true, blank: R, x: list[0]?.x, cheaper: S.pi[i] < 0, bases: S.B[i] * bases(S), save: list[0]?.save, list: pick(list), q: PoeEngine.risk(S, i, S.M.baseCost, 250).q };
    },
    /* Trois façons de faire : la moins chère, celle qui use le moins de bases, celle sans omen ni mécanique avancée. */
    compare: (m, S) => {
      const i = at(S, m), ex = m.start ? [m.start] : [], out = [row('best', S, i, { off: [], effort: 0 })];
      const effort = 4 * S.x / bases(S), few = get({ ...m.cfg, effort }, ex);
      if (few.ok && held(S, i) === S && bases(few) < bases(S) * .8) out.push(row('few', few, at(few, m), { off: [], effort }));
      const off = ['omen', 'desecrate', 'forge', 'blood', 'fracture', 'catalyse'], simple = get({ ...m.cfg, disabled: [...m.cfg.disabled, ...off] }, ex);
      if (simple.ok) out.push(row('simple', simple, at(simple, m), { off, effort: 0 }));
      return { ok: true, rows: out };
    },
    /* Prix maximal d'une base déjà commencée : ce qu'elle fait économiser par rapport à une base blanche. */
    starts: (m, S) => ({ ok: true, list: m.states.map((s, i) => ({ i, worth: S.x + S.M.baseCost - S.V[S.ids.get(S.M.enc(s))] })) }),
    /* Coût si l'affixe exclusif visé sort cinq fois moins souvent que la moyenne. */
    rare: (m, S) => { const r = get({ ...m.cfg, rare: .2 }, m.start && [m.start]); return { ok: r.ok, x: r.ok ? cost(r, at(r, m)) : 0 }; },
    /* Effet d'une erreur sur les poids estimés. */
    sens: (m, S) => { const l = [1 / 1.5, 1.5].map(hitMul => get({ ...m.cfg, hitMul }, m.start && [m.start])).filter(s => s.ok).map(s => cost(s, at(s, m))), x = cost(S, at(S, m)); return { ok: l.length === 2, lo: Math.min(x, ...l), hi: Math.max(x, ...l) }; }
  };
  root.PoeJob = function (m) {
    // coût moyen de plusieurs bases Magic, sans passer par la mémoire des recettes
    if (m.type === 'magic') return { ok: true, list: m.lists.map(targets => { const S = PoeEngine.solve({ ...m.cfg, targets }); return S.ok ? S.x + m.cfg.baseCost : null; }) };
    const S = get(m.cfg, [...(m.states || []), ...(m.state ? [m.state] : []), ...(m.start ? [m.start] : [])]); if (!S.ok) return { ok: false };
    return JOBS[m.type](m, S);
  };
  if (typeof importScripts === 'function') root.onmessage = e => { let r; try { r = PoeJob(e.data); } catch (x) { r = { ok: false, error: String(x && x.message || x) }; } root.postMessage({ id: e.data.id, r }); };
})(typeof self !== 'undefined' ? self : globalThis);
