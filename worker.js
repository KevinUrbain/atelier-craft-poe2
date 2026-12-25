/* Calculs hors du fil d'affichage. */
if (typeof importScripts === 'function') importScripts('engine.js');
(function (root) {
  const cache = new Map();
  function get(cfg, extra) {
    const key = JSON.stringify([cfg.cls, cfg.ilvl, cfg.baseCost, cfg.disabled, cfg.priceKey, cfg.targets.map(t => [t.k, t.s, t.f, t.g, t.t, t.minLevel])]);
    let S = cache.get(key);
    if (!S || extra && S.ok && !S.ids.has(S.M.enc(extra))) {
      S = PoeEngine.solve(cfg, extra ? [extra] : []); cache.delete(key); cache.set(key, S); if (cache.size > 8) cache.delete(cache.keys().next().value);
    }
    return S;
  }
  const strip = d => { if (d && d.outs) d.outs = d.outs.slice().sort((a, b) => b.p - a.p); return d; };
  root.PoeJob = function (m) {
    const S = get(m.cfg, m.state); if (!S.ok) return { ok: false };
    if (m.type === 'cost') return { ok: true, x: S.x };
    if (m.type === 'solve') return { ok: true, x: S.x, perTry: S.perTry, N: S.N, steps: PoeEngine.recipe(S, 0).map(strip), use: PoeEngine.consumption(S, 0) };
    const id = S.ids.get(S.M.enc(m.state));
    return { ok: true, x: S.x, d: strip(PoeEngine.describe(S, id)), steps: PoeEngine.recipe(S, id).map(strip) };
  };
  if (typeof importScripts === 'function') root.onmessage = e => { let r; try { r = PoeJob(e.data); } catch (x) { r = { ok: false, error: String(x && x.message || x) }; } root.postMessage({ id: e.data.id, r }); };
})(typeof self !== 'undefined' ? self : globalThis);
